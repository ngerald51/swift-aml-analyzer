// Main Application Module
import { Storage } from './storage.js';
import { MTParser } from './mt-parser.js';
import { MXParser } from './mx-parser.js';
import { TopologyView } from './topology-view.js';
import { AMLDetector } from './aml-detector.js';
import { sampleMessages, getSampleMessages } from './samples.js';

export class App {
    constructor() {
        this.storage = new Storage();
        this.mtParser = new MTParser();
        this.mxParser = new MXParser();
        this.topologyView = new TopologyView('topology-graph');
        this.amlDetector = new AMLDetector(this.storage.getSettings());

        this.transactions = [];
        this.selectedTransaction = null;
        this.currentView = 'topology';

        this.init();
    }

    async init() {
        // Initialize topology view
        this.topologyView.init();
        this.topologyView.setNodeClickCallback((node) => this.onNodeClick(node));

        // Bind UI events
        this.bindEvents();

        // Load saved messages
        await this.loadSavedMessages();

        // Initial render
        this.render();

        console.log('SWIFT AML Analyzer initialized');
    }

    bindEvents() {
        // File upload
        const fileInput = document.getElementById('file-upload');
        if (fileInput) {
            fileInput.addEventListener('change', (e) => this.handleFileUpload(e));
        }

        // Load samples button
        const loadSamplesBtn = document.getElementById('load-samples-btn');
        if (loadSamplesBtn) {
            loadSamplesBtn.addEventListener('click', () => this.loadSampleMessages());
        }

        // Explain risk button
        const explainRiskBtn = document.getElementById('explain-risk-btn');
        if (explainRiskBtn) {
            explainRiskBtn.addEventListener('click', () => this.explainCurrentRisk());
        }

        // Drag and drop
        document.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.stopPropagation();
        });

        document.addEventListener('drop', (e) => {
            e.preventDefault();
            e.stopPropagation();
            this.handleDrop(e);
        });

        // View toggle
        document.querySelectorAll('.view-btn').forEach(btn => {
            btn.addEventListener('click', (e) => this.switchView(e.target.dataset.view));
        });

        // Settings
        const settingsToggle = document.getElementById('settings-toggle');
        const closeSettings = document.getElementById('close-settings');
        const settingsModal = document.getElementById('settings-modal');

        if (settingsToggle) {
            settingsToggle.addEventListener('click', () => {
                settingsModal?.classList.remove('hidden');
                this.loadSettings();
            });
        }

        if (closeSettings) {
            closeSettings.addEventListener('click', () => {
                settingsModal?.classList.add('hidden');
            });
        }

        // Settings controls
        const compressionToggle = document.getElementById('compression-toggle');
        if (compressionToggle) {
            compressionToggle.checked = this.storage.getSetting('compression', false);
            compressionToggle.addEventListener('change', (e) => {
                this.storage.setCompression(e.target.checked);
            });
        }

        const structuringThreshold = document.getElementById('structuring-threshold');
        if (structuringThreshold) {
            structuringThreshold.value = this.storage.getSetting('structuringThreshold', 10000);
            structuringThreshold.addEventListener('change', (e) => {
                this.storage.saveSetting('structuringThreshold', parseInt(e.target.value));
                this.amlDetector.structuringThreshold = parseInt(e.target.value);
                this.analyzeAll();
            });
        }

        const highRiskCountries = document.getElementById('high-risk-countries');
        if (highRiskCountries) {
            const countries = this.storage.getSetting('highRiskCountries', ['IR', 'KP', 'AF', 'SY', 'MM', 'BY', 'RU']);
            highRiskCountries.value = countries.join(',');
            highRiskCountries.addEventListener('change', (e) => {
                const countries = e.target.value.split(',').map(c => c.trim().toUpperCase()).filter(Boolean);
                this.storage.saveSetting('highRiskCountries', countries);
                this.amlDetector.highRiskCountries = new Set(countries);
                this.analyzeAll();
            });
        }

        // Export data
        const exportBtn = document.getElementById('export-data');
        if (exportBtn) {
            exportBtn.addEventListener('click', () => this.exportData());
        }

        // Clear data
        const clearBtn = document.getElementById('clear-data');
        if (clearBtn) {
            clearBtn.addEventListener('click', () => this.clearAllData());
        }
    }

    loadSettings() {
        const settings = this.storage.getSettings();
        const compressionToggle = document.getElementById('compression-toggle');
        const structuringThreshold = document.getElementById('structuring-threshold');
        const highRiskCountries = document.getElementById('high-risk-countries');

        if (compressionToggle) compressionToggle.checked = settings.compression;
        if (structuringThreshold) structuringThreshold.value = settings.structuringThreshold;
        if (highRiskCountries) highRiskCountries.value = (settings.highRiskCountries || []).join(',');
    }

    async handleFileUpload(event) {
        const files = Array.from(event.target.files);
        await this.processFiles(files);
        event.target.value = ''; // Reset input
    }

    async handleDrop(event) {
        const files = Array.from(event.dataTransfer.files);
        await this.processFiles(files);
    }

    async processFiles(files) {
        for (const file of files) {
            try {
                const content = await this.readFile(file);
                const transaction = this.parseMessage(content, file.name);

                if (transaction) {
                    // Analyze for AML risks
                    transaction.risk = this.amlDetector.analyze(transaction);

                    // Save to storage
                    this.storage.addMessage(transaction);

                    // Add to transactions
                    this.transactions.push(transaction);

                    // Select the new transaction
                    this.selectedTransaction = transaction;
                }
            } catch (error) {
                console.error('Error processing file:', error);
                alert(`Error processing ${file.name}: ${error.message}`);
            }
        }

        this.render();
    }

    readFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.onerror = (e) => reject(e);
            reader.readAsText(file);
        });
    }

    parseMessage(content, filename) {
        // Try MT parser first
        if (this.mtParser.canParse(content)) {
            const parsed = this.mtParser.parse(content);
            if (parsed) {
                parsed.filename = filename;
                return parsed;
            }
        }

        // Try MX parser
        if (this.mxParser.canParse(content)) {
            const parsed = this.mxParser.parse(content);
            if (parsed) {
                parsed.filename = filename;
                return parsed;
            }
        }

        throw new Error('Unable to parse message format');
    }

    // Load sample messages for educational purposes
    async loadSampleMessages() {
        const samples = getSampleMessages();
        let loadedCount = 0;

        for (const sample of samples) {
            try {
                const transaction = this.parseMessage(sample.content, `${sample.name}.xml`);
                if (transaction) {
                    transaction.risk = this.amlDetector.analyze(transaction);
                    this.storage.addMessage(transaction);
                    this.transactions.push(transaction);
                    loadedCount++;
                }
            } catch (error) {
                console.error(`Error loading sample ${sample.name}:`, error);
            }
        }

        if (loadedCount > 0) {
            this.selectedTransaction = this.transactions[0];
            this.render();
            this.showLesson(`📚 Loaded ${loadedCount} sample messages! Each demonstrates different SWIFT message types and AML risk patterns. Select a message to analyze.`);
        }
    }

    async loadSavedMessages() {
        const messages = this.storage.getMessages();

        for (const message of messages) {
            // Re-analyze if needed
            if (!message.risk) {
                message.risk = this.amlDetector.analyze(message);
            }
            this.transactions.push(message);
        }

        if (this.transactions.length > 0) {
            this.selectedTransaction = this.transactions[0];
        }
    }

    analyzeAll() {
        this.transactions.forEach(tx => {
            tx.risk = this.amlDetector.analyze(tx);
        });
        this.render();
    }

    render() {
        this.renderMessageList();
        this.renderRiskSummary();
        this.renderTransactionDetails();
        this.renderTopology();
        this.renderListView();
        this.renderRawView();
        this.renderRiskPanel();
        this.updateLesson();
    }

    renderMessageList() {
        const container = document.getElementById('message-list');
        if (!container) return;

        if (this.transactions.length === 0) {
            container.innerHTML = '<p class="empty-state">Upload a SWIFT message or load samples to begin learning</p>';
            return;
        }

        container.innerHTML = this.transactions.map(tx => {
            const isSelected = this.selectedTransaction?.id === tx.id;
            const riskClass = tx.risk?.level || 'minimal';
            const data = tx.parsed;

            return `
                <div class="message-item ${isSelected ? 'selected' : ''} risk-${riskClass}"
                     data-id="${tx.id}"
                     onclick="window.app.selectTransaction('${tx.id}')">
                    <div class="message-type">${this.getMessageTypeLabel(tx.type)}</div>
                    <div class="message-summary">
                        ${data?.amount ? `$${data.amount.toLocaleString()} ${data.currency || ''}` : 'N/A'}
                        ${data?.source?.name ? `• ${data.source.name}` : ''}
                    </div>
                    ${tx.risk?.score > 0 ? `<span class="message-risk risk-${riskClass}">${tx.risk.level} (${tx.risk.score})</span>` : ''}
                </div>
            `;
        }).join('');
    }

    getMessageTypeLabel(type) {
        const labels = {
            'pain.001': 'pain.001 (Customer Payment)',
            'pacs.008': 'pacs.008 (Bank Transfer)',
            'pacs.009': 'pacs.009 (Interbank)',
            'MT103': 'MT103 (Customer Credit)',
            'MT202': 'MT202 (Bank Transfer)'
        };
        return labels[type] || type;
    }

    renderRiskSummary() {
        const counts = {
            total: this.transactions.length,
            critical: 0,
            high: 0,
            medium: 0,
            low: 0
        };

        this.transactions.forEach(tx => {
            if (tx.risk?.level) {
                counts[tx.risk.level] = (counts[tx.risk.level] || 0) + 1;
            }
        });

        const totalEl = document.getElementById('total-count');
        const criticalEl = document.getElementById('critical-count');
        const highEl = document.getElementById('high-count');
        const mediumEl = document.getElementById('medium-count');
        const lowEl = document.getElementById('low-count');

        if (totalEl) totalEl.textContent = counts.total;
        if (criticalEl) criticalEl.textContent = counts.critical;
        if (highEl) highEl.textContent = counts.high;
        if (mediumEl) mediumEl.textContent = counts.medium;
        if (lowEl) lowEl.textContent = counts.low;
    }

    renderTransactionDetails() {
        const container = document.getElementById('transaction-info');
        const panel = document.getElementById('selected-details');

        if (!container || !panel) return;

        if (!this.selectedTransaction) {
            panel.style.display = 'none';
            return;
        }

        panel.style.display = 'block';

        const data = this.selectedTransaction.parsed;
        if (!data) {
            container.innerHTML = '<p>No details available</p>';
            return;
        }

        container.innerHTML = `
            <div class="info-row">
                <span class="info-label">Message ID</span>
                <span class="info-value" title="${this.selectedTransaction.id}">${this.truncate(this.selectedTransaction.id, 20)}</span>
            </div>
            <div class="info-row">
                <span class="info-label">Amount</span>
                <span class="info-value">$${(data.amount || 0).toLocaleString()} ${data.currency || ''}</span>
            </div>
            <div class="info-row">
                <span class="info-label">Value Date</span>
                <span class="info-value">${data.valueDate || 'N/A'}</span>
            </div>
            <div class="info-row">
                <span class="info-label">Source</span>
                <span class="info-value" title="${data.source?.name || ''}">${this.truncate(data.source?.name, 20) || 'N/A'}</span>
            </div>
            <div class="info-row">
                <span class="info-label">Beneficiary</span>
                <span class="info-value" title="${data.beneficiary?.name || ''}">${this.truncate(data.beneficiary?.name, 20) || 'N/A'}</span>
            </div>
            <div class="info-row">
                <span class="info-label">Intermediaries</span>
                <span class="info-value">${(data.intermediaries || []).length}</span>
            </div>
            <div class="info-row">
                <span class="info-label">Chain Length</span>
                <span class="info-value">${(data.chain || []).length} entities</span>
            </div>
        `;

        this.renderTransactionExplanation();
    }

    renderTransactionExplanation() {
        const container = document.getElementById('transaction-explanation');
        if (!container || !this.selectedTransaction) return;

        const data = this.selectedTransaction.parsed;
        const type = this.selectedTransaction.type;

        let explanation = '';

        if (type === 'pain.001') {
            explanation = `
                <h4>📖 Understanding this pain.001 Message</h4>
                <p>This is a <strong>Customer Credit Transfer Initiation</strong> message. It represents a payment initiated by a customer (the debtor) to pay another party (the creditor).</p>
                <ul>
                    <li><strong>Debtor:</strong> ${data.source?.name || 'N/A'} - The entity paying the money</li>
                    <li><strong>Creditor:</strong> ${data.beneficiary?.name || 'N/A'} - The entity receiving the payment</li>
                    <li><strong>Amount:</strong> $${(data.amount || 0).toLocaleString()} ${data.currency || ''}</li>
                </ul>
                <p>This message flows from the debtor's bank to the creditor's bank through the SWIFT network.</p>
            `;
        } else if (type === 'pacs.008') {
            explanation = `
                <h4>📖 Understanding this pacs.008 Message</h4>
                <p>This is an <strong>FI to FI Customer Credit Transfer</strong> - a message sent between financial institutions to move customer funds.</p>
                <ul>
                    <li><strong>Settlement Amount:</strong> $${(data.amount || 0).toLocaleString()} ${data.currency || ''}</li>
                    <li><strong>Intermediary Banks:</strong> ${(data.intermediaries || []).length} institutions involved in routing</li>
                    <li><strong>Value Date:</strong> ${data.valueDate || 'N/A'} - When funds become available</li>
                </ul>
                <p>Each intermediary bank in the chain adds processing time and fees. More intermediaries can increase costs and risk.</p>
            `;
        } else if (type === 'pacs.009') {
            explanation = `
                <h4>📖 Understanding this pacs.009 Message</h4>
                <p>This is a <strong>Financial Institution Credit Transfer</strong> - banks moving money between themselves, not on behalf of customers.</p>
                <ul>
                    <li><strong>Settlement:</strong> $${(data.amount || 0).toLocaleString()} ${data.currency || ''}</li>
                    <li><strong>Source Institution:</strong> ${data.source?.name || data.source?.bic || 'N/A'}</li>
                    <li><strong>Destination Institution:</strong> ${data.beneficiary?.name || data.beneficiary?.bic || 'N/A'}</li>
                </ul>
                <p>These transfers settle nostro/vostro accounts between correspondent banks.</p>
            `;
        }

        container.innerHTML = explanation;
    }

    renderTopology() {
        if (this.currentView !== 'topology') return;

        const graphContainer = document.getElementById('topology-graph');
        if (!graphContainer) return;

        // Clear the welcome message if we have transactions
        if (this.transactions.length > 0) {
            const overlay = graphContainer.querySelector('.edu-overlay');
            if (overlay) {
                overlay.style.display = 'none';
            }
        }

        if (this.transactions.length === 0) {
            this.topologyView.clear();
            return;
        }

        this.topologyView.render(this.transactions);
    }

    renderListView() {
        const tbody = document.getElementById('transaction-table-body');
        if (!tbody) return;

        if (this.transactions.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 40px;">No transactions loaded. Upload a message or load samples.</td></tr>';
            return;
        }

        tbody.innerHTML = this.transactions.map(tx => {
            const data = tx.parsed;
            const riskLevel = tx.risk?.level || 'minimal';
            const riskScore = tx.risk?.score || 0;

            return `
                <tr data-id="${tx.id}" onclick="window.app.selectTransaction('${tx.id}')">
                    <td>${this.getMessageTypeLabel(tx.type)}</td>
                    <td>${data?.amount ? `$${data.amount.toLocaleString()} ${data.currency || ''}` : 'N/A'}</td>
                    <td title="${data?.source?.name || ''}">${this.truncate(data?.source?.name, 20) || 'N/A'}</td>
                    <td title="${data?.beneficiary?.name || ''}">${this.truncate(data?.beneficiary?.name, 20) || 'N/A'}</td>
                    <td><span class="risk-badge ${riskLevel}">${riskScore}</span></td>
                    <td>${(tx.risk?.flags || []).slice(0, 2).map(f => f.type).join(', ')}${(tx.risk?.flags || []).length > 2 ? '...' : ''}</td>
                </tr>
            `;
        }).join('');
    }

    renderRawView() {
        const container = document.getElementById('raw-content');
        if (!container) return;

        if (!this.selectedTransaction) {
            container.textContent = 'Select a transaction to view its raw content';
            return;
        }

        container.textContent = this.selectedTransaction.raw || 'No raw content available';
    }

    renderRiskPanel() {
        const scoreEl = document.getElementById('risk-score');
        const levelEl = document.getElementById('risk-level');
        const flagsEl = document.getElementById('risk-flags');

        if (!scoreEl || !levelEl || !flagsEl) return;

        if (!this.selectedTransaction || !this.selectedTransaction.risk) {
            scoreEl.textContent = '--';
            scoreEl.className = 'risk-score';
            levelEl.textContent = 'No Selection';
            levelEl.className = 'risk-level';
            flagsEl.innerHTML = '';
            return;
        }

        const risk = this.selectedTransaction.risk;
        const level = risk.level;

        scoreEl.textContent = `${risk.score}/100`;
        scoreEl.className = `risk-score ${level}`;

        levelEl.textContent = level.toUpperCase();
        levelEl.className = `risk-level ${level}`;

        if (risk.flags && risk.flags.length > 0) {
            flagsEl.innerHTML = risk.flags.map(flag => `
                <div class="risk-flag" title="${flag.description}">${flag.type.replace(/_/g, ' ')}</div>
            `).join('');
        } else {
            flagsEl.innerHTML = '<span style="color: #5c6bc0; font-size: 0.875rem;">No risk flags detected</span>';
        }
    }

    // Show lesson content
    showLesson(content) {
        const lessonContainer = document.getElementById('lesson-content');
        if (lessonContainer) {
            lessonContainer.innerHTML = `<p>${content}</p>`;
        }
    }

    // Update lesson based on current transaction
    updateLesson() {
        if (!this.selectedTransaction) {
            this.showLesson('Upload a message or load samples to begin learning about SWIFT and AML.');
            return;
        }

        const tx = this.selectedTransaction;
        const risk = tx.risk;

        let lesson = `<h4>Analyzing ${this.getMessageTypeLabel(tx.type)}</h4>`;

        if (risk?.flags?.length > 0) {
            lesson += '<p><strong>Risk Analysis:</strong></p><ul>';
            risk.flags.forEach(flag => {
                lesson += `<li><strong>${flag.type.replace(/_/g, ' ')}:</strong> ${flag.description}</li>`;
            });
            lesson += '</ul>';

            if (risk.score >= 60) {
                lesson += '<p>⚠️ This transaction shows multiple high-risk indicators that would warrant enhanced due diligence in a real compliance scenario.</p>';
            }
        } else {
            lesson += '<p>This transaction shows no significant AML risk factors. It follows standard payment patterns.</p>';
        }

        lesson += `<p><strong>Learning Tip:</strong> ${this.getLearningTip(tx.type, risk)}</p>`;

        this.showLesson(lesson);
    }

    getLearningTip(type, risk) {
        if (risk?.score >= 60) {
            return 'High-risk transactions like this one would typically be escalated to a compliance officer for review in a financial institution.';
        }
        if (risk?.score >= 40) {
            return 'Medium-risk transactions may require additional documentation or monitoring depending on institutional policies.';
        }
        if (type === 'pacs.008') {
            return 'pacs.008 messages typically move through correspondent banks. Each bank in the chain verifies the transaction and deducts fees.';
        }
        if (type === 'pain.001') {
            return 'pain.001 is the most common message for customer-initiated payments. It contains all necessary details for the beneficiary to identify the payment.';
        }
        return 'Understanding message types helps compliance officers identify unusual patterns that may indicate money laundering.';
    }

    // Explain current risk in detail
    explainCurrentRisk() {
        if (!this.selectedTransaction || !this.selectedTransaction.risk) {
            alert('Select a transaction first to see risk explanation.');
            return;
        }

        const risk = this.selectedTransaction.risk;
        const container = document.getElementById('risk-explanation');
        if (!container) return;

        let explanation = `
            <h4>🔍 Risk Analysis Breakdown</h4>
            <p><strong>Overall Risk Score:</strong> ${risk.score}/100</p>
            <p><strong>Risk Level:</strong> ${risk.level.toUpperCase()}</p>
        `;

        if (risk.flags?.length > 0) {
            explanation += '<h5>Detected Risk Factors:</h5><ul>';
            risk.flags.forEach(flag => {
                explanation += `<li><strong>${flag.type.replace(/_/g, ' ')}</strong> (${flag.severity}): ${flag.description}</li>`;
            });
            explanation += '</ul>';
        }

        if (risk.recommendations?.length > 0) {
            explanation += '<h5>Compliance Recommendations:</h5><ul>';
            risk.recommendations.forEach(rec => {
                explanation += `<li>${rec}</li>`;
            });
            explanation += '</ul>';
        }

        explanation += `<p><strong>Why this matters:</strong> ${risk.summary}</p>`;

        container.innerHTML = explanation;
        container.classList.remove('hidden');
    }

    selectTransaction(id) {
        this.selectedTransaction = this.transactions.find(t => t.id === id);
        this.render();
    }

    onNodeClick(node) {
        const tx = this.transactions.find(t => t.id === node.txId);
        if (tx) {
            this.selectedTransaction = tx;
            this.render();
        }
    }

    switchView(viewName) {
        this.currentView = viewName;

        // Update button states
        document.querySelectorAll('.view-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.view === viewName);
        });

        // Update view visibility
        document.querySelectorAll('.view').forEach(view => {
            view.classList.toggle('active', view.id === `${viewName}-view`);
        });

        // Re-render if needed
        if (viewName === 'topology') {
            this.renderTopology();
        } else if (viewName === 'list') {
            this.renderListView();
        } else if (viewName === 'raw') {
            this.renderRawView();
        } else if (viewName === 'learn') {
            // Learn view is static HTML
        }
    }

    exportData() {
        const data = this.storage.exportData();
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `swift-analyzer-export-${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);
    }

    clearAllData() {
        if (confirm('Are you sure you want to clear all data? This cannot be undone.')) {
            this.storage.clearMessages();
            this.transactions = [];
            this.selectedTransaction = null;
            this.render();
        }
    }

    truncate(str, maxLength) {
        if (!str) return '';
        return str.length > maxLength ? str.substring(0, maxLength - 3) + '...' : str;
    }
}