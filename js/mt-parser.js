// MT Parser for legacy SWIFT messages (MT101, MT103, MT202)
export class MTParser {
    constructor() {
        this.supportedTypes = ['MT101', 'MT103', 'MT202'];
    }

    // Detect if content is an MT message
    canParse(content) {
        if (!content || typeof content !== 'string') return false;
        const trimmed = content.trim();
        return trimmed.startsWith('{1:') ||
               trimmed.includes(':20:') ||
               /^MT\d{3}/.test(trimmed);
    }

    // Get message type from content
    getMessageType(content) {
        // Try to find message type in header
        const typeMatch = content.match(/\{2:[^}]*?(\d{3})/);
        if (typeMatch) {
            return `MT${typeMatch[1]}`;
        }
        // Try to find MTxxx pattern
        const patternMatch = content.match(/MT(101|103|202)/);
        if (patternMatch) {
            return `MT${patternMatch[1]}`;
        }
        return 'MTUNKNOWN';
    }

    // Parse MT message
    parse(content) {
        try {
            const messageType = this.getMessageType(content);
            const blocks = this.parseBlocks(content);
            const fields = this.parseFields(blocks.text || content);

            return {
                id: this.generateId(),
                type: messageType,
                format: 'MT',
                raw: content,
                blocks,
                fields,
                parsed: this.extractTransactionData(messageType, fields),
                parsedAt: new Date().toISOString()
            };
        } catch (e) {
            console.error('MT Parse error:', e);
            return null;
        }
    }

    // Parse SWIFT blocks {1:}, {2:}, etc.
    parseBlocks(content) {
        const blocks = {};
        const blockRegex = /\{(\d):([^}]*)\}/g;
        let match;

        while ((match = blockRegex.exec(content)) !== null) {
            blocks[`block${match[1]}`] = match[2];
        }

        // Extract text block (block 4) - contains the actual message fields
        const textMatch = content.match(/\{4:[^}]*\}([^]*?)(\-\}|$)/);
        if (textMatch) {
            blocks.text = textMatch[1];
        }

        return blocks;
    }

    // Parse MT fields :xx:value format
    parseFields(text) {
        const fields = {};
        if (!text) return fields;

        // Split by field markers :xx:
        const fieldRegex = /:(\d{2}[A-Z]?):([^:]*(?=:\d{2}[A-Z]?:|$))/gs;
        let match;

        while ((match = fieldRegex.exec(text)) !== null) {
            const fieldCode = match[1];
            const fieldValue = match[2].trim().replace(/\n/g, ' ');

            if (fields[fieldCode]) {
                // Handle multiple occurrences
                if (!Array.isArray(fields[fieldCode])) {
                    fields[fieldCode] = [fields[fieldCode]];
                }
                fields[fieldCode].push(fieldValue);
            } else {
                fields[fieldCode] = fieldValue;
            }
        }

        return fields;
    }

    // Extract transaction data based on message type
    extractTransactionData(messageType, fields) {
        const data = {
            transactionReference: fields['20'] || '',
            amount: null,
            currency: null,
            valueDate: null,
            source: null,
            beneficiary: null,
            intermediaries: []
        };

        // Extract amount and currency from field 32B (MT103) or 19 (MT202)
        const amountField = fields['32B'] || fields['19'];
        if (amountField) {
            const amountMatch = amountField.match(/([A-Z]{3})([\d,.]+)/);
            if (amountMatch) {
                data.currency = amountMatch[1];
                data.amount = parseFloat(amountMatch[2].replace(/,/g, ''));
            }
        }

        // Extract value date from field 32A
        if (fields['32A']) {
            const dateMatch = fields['32A'].match(/^(\d{6})/);
            if (dateMatch) {
                data.valueDate = this.parseSwiftDate(dateMatch[1]);
            }
        }

        // Extract ordering customer (source) - Field 50A, 50F, 50K
        const orderingCustomer = this.parseParty(fields['50A'] || fields['50F'] || fields['50K']);
        if (orderingCustomer) {
            data.source = {
                ...orderingCustomer,
                role: 'source',
                type: 'ordering_customer'
            };
        }

        // Extract beneficiary - Field 59A, 59F, 59
        const beneficiary = this.parseParty(fields['59A'] || fields['59F'] || fields['59']);
        if (beneficiary) {
            data.beneficiary = {
                ...beneficiary,
                role: 'beneficiary',
                type: 'beneficiary_customer'
            };
        }

        // Extract ordering institution - Field 52A, 52D
        const orderingInst = this.parseParty(fields['52A'] || fields['52D']);
        if (orderingInst) {
            data.intermediaries.push({
                ...orderingInst,
                role: 'intermediary',
                type: 'ordering_institution'
            });
        }

        // Extract intermediary - Field 56A, 56D
        const intermediary = this.parseParty(fields['56A'] || fields['56D']);
        if (intermediary) {
            data.intermediaries.push({
                ...intermediary,
                role: 'intermediary',
                type: 'intermediary'
            });
        }

        // Extract account with institution - Field 57A, 57B, 57D
        const accountWith = this.parseParty(fields['57A'] || fields['57B'] || fields['57D']);
        if (accountWith) {
            data.intermediaries.push({
                ...accountWith,
                role: 'intermediary',
                type: 'account_with_institution'
            });
        }

        // Extract beneficiary institution - Field 58A, 58D
        const beneficiaryInst = this.parseParty(fields['58A'] || fields['58D']);
        if (beneficiaryInst) {
            data.intermediaries.push({
                ...beneficiaryInst,
                role: 'intermediary',
                type: 'beneficiary_institution'
            });
        }

        // Build transaction chain
        data.chain = this.buildChain(data);

        return data;
    }

    // Parse party information from MT field
    parseParty(fieldValue) {
        if (!fieldValue) return null;

        const party = {
            name: '',
            bic: '',
            account: '',
            country: '',
            address: ''
        };

        // Check for BIC (starts with /)
        const bicMatch = fieldValue.match(/^\/([A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?)/);
        if (bicMatch) {
            party.bic = bicMatch[1];
            party.country = bicMatch[1].substring(4, 6);
        }

        // Check for account number
        const accountMatch = fieldValue.match(/\/\/([A-Z0-9]+)/);
        if (accountMatch) {
            party.account = accountMatch[1];
        }

        // Extract name (usually after BIC or at start)
        const lines = fieldValue.split('\n').map(l => l.trim()).filter(l => l);
        if (lines.length > 0) {
            const firstLine = lines[0].replace(/^\/[A-Z0-9]+/, '').trim();
            party.name = firstLine || lines[1] || '';

            // Address is remaining lines
            if (lines.length > 1) {
                party.address = lines.slice(1).join(', ');
            }
        }

        return party;
    }

    // Build transaction chain from source to beneficiary
    buildChain(data) {
        const chain = [];

        if (data.source) {
            chain.push(data.source);
        }

        if (data.intermediaries) {
            chain.push(...data.intermediaries);
        }

        if (data.beneficiary) {
            chain.push(data.beneficiary);
        }

        return chain;
    }

    // Parse SWIFT date format (YYMMDD)
    parseSwiftDate(dateStr) {
        if (!dateStr || dateStr.length !== 6) return null;

        const year = parseInt(dateStr.substring(0, 2));
        const month = parseInt(dateStr.substring(2, 4)) - 1;
        const day = parseInt(dateStr.substring(4, 6));

        // Assume 2000s for years 00-49, 1900s for 50-99
        const fullYear = year < 50 ? 2000 + year : 1900 + year;

        return new Date(fullYear, month, day).toISOString().split('T')[0];
    }

    // Generate unique ID
    generateId() {
        return `mt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }
}