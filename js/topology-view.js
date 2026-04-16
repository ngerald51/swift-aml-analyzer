// Topology View - D3.js visualization of transaction flows
export class TopologyView {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.svg = null;
        this.simulation = null;
        this.nodes = [];
        this.links = [];
        this.selectedNode = null;
        this.width = 0;
        this.height = 0;
        this.onNodeClick = null;
    }

    // Initialize the SVG container
    init() {
        if (!this.container) return;

        this.width = this.container.clientWidth;
        this.height = this.container.clientHeight;

        // Clear existing content
        this.container.innerHTML = '';

        // Create SVG
        this.svg = d3.select(this.container)
            .append('svg')
            .attr('width', this.width)
            .attr('height', this.height)
            .attr('viewBox', [0, 0, this.width, this.height]);

        // Add zoom behavior
        const zoom = d3.zoom()
            .scaleExtent([0.1, 4])
            .on('zoom', (event) => {
                this.g.attr('transform', event.transform);
            });

        this.svg.call(zoom);

        // Create a group for the graph
        this.g = this.svg.append('g');

        // Define arrow markers
        this.defs = this.svg.append('defs');

        // Normal link marker
        this.defs.append('marker')
            .attr('id', 'arrow-normal')
            .attr('viewBox', '0 -5 10 10')
            .attr('refX', 25)
            .attr('refY', 0)
            .attr('markerWidth', 6)
            .attr('markerHeight', 6)
            .attr('orient', 'auto')
            .append('path')
            .attr('d', 'M0,-5L10,0L0,5')
            .attr('fill', '#5c6bc0');

        // High risk link marker
        this.defs.append('marker')
            .attr('id', 'arrow-high-risk')
            .attr('viewBox', '0 -5 10 10')
            .attr('refX', 25)
            .attr('refY', 0)
            .attr('markerWidth', 6)
            .attr('markerHeight', 6)
            .attr('orient', 'auto')
            .append('path')
            .attr('d', 'M0,-5L10,0L0,5')
            .attr('fill', '#ff1744');

        // Handle window resize
        window.addEventListener('resize', () => this.handleResize());
    }

    // Build graph data from transaction
    buildGraphData(transactions) {
        const nodes = new Map();
        const links = [];

        transactions.forEach(tx => {
            const data = tx.parsed;
            if (!data || !data.chain) return;

            // Create nodes for each entity in the chain
            data.chain.forEach((entity, index) => {
                const id = entity.bic || entity.name || `entity_${index}_${tx.id}`;
                const key = `${id}_${tx.id}`;

                if (!nodes.has(key)) {
                    nodes.set(key, {
                        id: key,
                        entityId: id,
                        name: entity.name || entity.bic || 'Unknown',
                        bic: entity.bic,
                        country: entity.country,
                        role: entity.role,
                        type: entity.type,
                        address: entity.address,
                        account: entity.account,
                        txId: tx.id,
                        riskLevel: tx.risk?.level || 'minimal'
                    });
                }
            });

            // Create links between consecutive entities
            for (let i = 0; i < data.chain.length - 1; i++) {
                const sourceEntity = data.chain[i];
                const targetEntity = data.chain[i + 1];
                const sourceId = (sourceEntity.bic || sourceEntity.name || `entity_${i}_${tx.id}`) + `_${tx.id}`;
                const targetId = (targetEntity.bic || targetEntity.name || `entity_${i+1}_${tx.id}`) + `_${tx.id}`;

                links.push({
                    source: sourceId,
                    target: targetId,
                    amount: data.amount,
                    currency: data.currency,
                    valueDate: data.valueDate,
                    txId: tx.id,
                    riskLevel: tx.risk?.level || 'minimal',
                    isHighRisk: ['critical', 'high'].includes(tx.risk?.level)
                });
            }
        });

        return { nodes: Array.from(nodes.values()), links };
    }

    // Render transactions as a topology graph
    render(transactions) {
        if (!this.svg) {
            this.init();
        }

        const graphData = this.buildGraphData(transactions);
        this.nodes = graphData.nodes;
        this.links = graphData.links;

        // Clear existing graph
        this.g.selectAll('*').remove();

        if (this.nodes.length === 0) {
            this.showEmptyState();
            return;
        }

        // Create force simulation
        this.simulation = d3.forceSimulation(this.nodes)
            .force('link', d3.forceLink(this.links).id(d => d.id).distance(150))
            .force('charge', d3.forceManyBody().strength(-500))
            .force('center', d3.forceCenter(this.width / 2, this.height / 2))
            .force('collision', d3.forceCollide().radius(50));

        // Create links
        const link = this.g.append('g')
            .attr('class', 'links')
            .selectAll('line')
            .data(this.links)
            .join('line')
            .attr('class', d => `link ${d.isHighRisk ? 'high-risk' : ''}`)
            .attr('stroke', d => d.isHighRisk ? '#ff1744' : '#5c6bc0')
            .attr('stroke-width', d => d.isHighRisk ? 3 : 1.5)
            .attr('marker-end', d => d.isHighRisk ? 'url(#arrow-high-risk)' : 'url(#arrow-normal)');

        // Create nodes group
        const node = this.g.append('g')
            .attr('class', 'nodes')
            .selectAll('g')
            .data(this.nodes)
            .join('g')
            .attr('class', 'node')
            .call(d3.drag()
                .on('start', (event, d) => this.dragstarted(event, d))
                .on('drag', (event, d) => this.dragged(event, d))
                .on('end', (event, d) => this.dragended(event, d)));

        // Add circles to nodes
        node.append('circle')
            .attr('r', 20)
            .attr('fill', d => this.getNodeColor(d))
            .attr('stroke', d => this.getNodeStrokeColor(d))
            .attr('stroke-width', 3);

        // Add icons based on role
        node.append('text')
            .attr('dy', 5)
            .attr('text-anchor', 'middle')
            .attr('font-size', '16px')
            .text(d => this.getNodeIcon(d));

        // Add labels
        node.append('text')
            .attr('dy', 35)
            .attr('text-anchor', 'middle')
            .text(d => this.truncateText(d.name, 20))
            .attr('fill', '#e8eaf6')
            .attr('font-size', '10px');

        // Add BIC labels
        node.append('text')
            .attr('dy', 48)
            .attr('text-anchor', 'middle')
            .text(d => d.bic ? this.truncateText(d.bic, 15) : '')
            .attr('fill', '#5c6bc0')
            .attr('font-size', '8px');

        // Add interactivity
        node.on('click', (event, d) => {
            event.stopPropagation();
            this.selectNode(d);
            if (this.onNodeClick) {
                this.onNodeClick(d);
            }
        });

        node.on('mouseover', (event, d) => {
            this.showTooltip(event, d);
        });

        node.on('mouseout', () => {
            this.hideTooltip();
        });

        // Update positions on tick
        this.simulation.on('tick', () => {
            link
                .attr('x1', d => d.source.x)
                .attr('y1', d => d.source.y)
                .attr('x2', d => d.target.x)
                .attr('y2', d => d.target.y);

            node.attr('transform', d => `translate(${d.x},${d.y})`);
        });

        // Click on background to deselect
        this.svg.on('click', () => {
            this.deselectNode();
        });
    }

    // Get color based on role
    getNodeColor(node) {
        const colors = {
            source: '#00c853',
            beneficiary: '#ff1744',
            intermediary: '#00b0ff'
        };

        // If transaction is high risk, use darker shade
        if (node.riskLevel === 'critical' || node.riskLevel === 'high') {
            const baseColor = colors[node.role] || '#5c6bc0';
            return this.darkenColor(baseColor, 20);
        }

        return colors[node.role] || '#5c6bc0';
    }

    // Get stroke color based on risk
    getNodeStrokeColor(node) {
        const riskColors = {
            critical: '#ff1744',
            high: '#ffd600',
            medium: '#00b0ff',
            low: '#00c853',
            minimal: '#5c6bc0'
        };
        return riskColors[node.riskLevel] || '#5c6bc0';
    }

    // Get icon based on role
    getNodeIcon(node) {
        const icons = {
            source: 'S',
            beneficiary: 'B',
            intermediary: 'I'
        };
        return icons[node.role] || '?';
    }

    // Show empty state
    showEmptyState() {
        this.g.append('text')
            .attr('x', this.width / 2)
            .attr('y', this.height / 2)
            .attr('text-anchor', 'middle')
            .attr('fill', '#5c6bc0')
            .attr('font-size', '14px')
            .text('No transactions to display. Upload a message to see the topology.');
    }

    // Select a node
    selectNode(node) {
        this.deselectNode();
        this.selectedNode = node;

        // Highlight selected node
        this.g.selectAll('.node')
            .filter(d => d.id === node.id)
            .select('circle')
            .attr('stroke', '#fff')
            .attr('stroke-width', 4);

        // Highlight connected links
        this.g.selectAll('.link')
            .attr('stroke-opacity', d =>
                (d.source.id === node.id || d.target.id === node.id) ? 1 : 0.2
            );
    }

    // Deselect node
    deselectNode() {
        this.selectedNode = null;

        this.g.selectAll('.node circle')
            .attr('stroke', d => this.getNodeStrokeColor(d))
            .attr('stroke-width', 3);

        this.g.selectAll('.link')
            .attr('stroke-opacity', 0.6);
    }

    // Show tooltip
    showTooltip(event, node) {
        const tooltip = document.getElementById('tooltip');
        if (!tooltip) return;

        let content = `<h4>${node.name}</h4>`;
        content += `<div class="tooltip-row"><span class="tooltip-label">Role:</span><span class="tooltip-value">${node.role}</span></div>`;
        content += `<div class="tooltip-row"><span class="tooltip-label">Type:</span><span class="tooltip-value">${node.type}</span></div>`;
        if (node.bic) {
            content += `<div class="tooltip-row"><span class="tooltip-label">BIC:</span><span class="tooltip-value">${node.bic}</span></div>`;
        }
        if (node.country) {
            content += `<div class="tooltip-row"><span class="tooltip-label">Country:</span><span class="tooltip-value">${node.country}</span></div>`;
        }
        if (node.account) {
            content += `<div class="tooltip-row"><span class="tooltip-label">Account:</span><span class="tooltip-value">${node.account}</span></div>`;
        }

        tooltip.innerHTML = content;
        tooltip.classList.remove('hidden');

        // Position tooltip
        const rect = this.container.getBoundingClientRect();
        tooltip.style.left = `${event.pageX + 10}px`;
        tooltip.style.top = `${event.pageY + 10}px`;
    }

    // Hide tooltip
    hideTooltip() {
        const tooltip = document.getElementById('tooltip');
        if (tooltip) {
            tooltip.classList.add('hidden');
        }
    }

    // Drag handlers
    dragstarted(event, d) {
        if (!event.active) this.simulation.alphaTarget(0.3).restart();
        d.fx = d.x;
        d.fy = d.y;
    }

    dragged(event, d) {
        d.fx = event.x;
        d.fy = event.y;
    }

    dragended(event, d) {
        if (!event.active) this.simulation.alphaTarget(0);
        d.fx = null;
        d.fy = null;
    }

    // Handle window resize
    handleResize() {
        if (!this.container || !this.svg) return;

        this.width = this.container.clientWidth;
        this.height = this.container.clientHeight;

        this.svg
            .attr('width', this.width)
            .attr('height', this.height)
            .attr('viewBox', [0, 0, this.width, this.height]);

        if (this.simulation) {
            this.simulation.force('center', d3.forceCenter(this.width / 2, this.height / 2));
            this.simulation.alpha(0.3).restart();
        }
    }

    // Utility: Truncate text
    truncateText(text, maxLength) {
        if (!text) return '';
        return text.length > maxLength ? text.substring(0, maxLength - 3) + '...' : text;
    }

    // Utility: Darken color
    darkenColor(color, percent) {
        const num = parseInt(color.replace('#', ''), 16);
        const amt = Math.round(2.55 * percent);
        const R = (num >> 16) - amt;
        const G = (num >> 8 & 0x00FF) - amt;
        const B = (num & 0x0000FF) - amt;
        return '#' + (0x1000000 + (R < 255 ? R < 1 ? 0 : R : 255) * 0x10000 +
            (G < 255 ? G < 1 ? 0 : G : 255) * 0x100 +
            (B < 255 ? B < 1 ? 0 : B : 255)).toString(16).slice(1);
    }

    // Clear the graph
    clear() {
        if (this.g) {
            this.g.selectAll('*').remove();
        }
        this.nodes = [];
        this.links = [];
        if (this.simulation) {
            this.simulation.stop();
        }
    }

    // Set callback for node click
    setNodeClickCallback(callback) {
        this.onNodeClick = callback;
    }
}