// MX Parser for ISO 20022 messages (Pain.001, Pacs.008, Pacs.009)
export class MXParser {
    constructor() {
        this.supportedTypes = ['pain.001', 'pacs.008', 'pacs.009'];
    }

    // Detect if content is an MX message
    canParse(content) {
        if (!content || typeof content !== 'string') {
            console.log('MX canParse: content is not a string');
            return false;
        }
        const trimmed = content.trim();
        const result = trimmed.startsWith('<?xml') ||
               trimmed.startsWith('<Document') ||
               trimmed.includes('<?xml version');
        console.log('MX canParse:', result, 'starts with:', trimmed.substring(0, 50));
        return result;
    }

    // Get message type from XML
    getMessageType(doc) {
        const documentElement = doc.documentElement;
        const tagName = documentElement.tagName.toLowerCase();

        // Check xmlns attributes first (most reliable)
        const xmlns = documentElement.getAttribute('xmlns') || '';
        if (xmlns.includes('pain.001')) return 'pain.001';
        if (xmlns.includes('pacs.008')) return 'pacs.008';
        if (xmlns.includes('pacs.009')) return 'pacs.009';

        // Check for Document element and its children
        if (tagName === 'document' || tagName.endsWith(':document')) {
            // Check child elements for message type
            const children = documentElement.children;
            for (let i = 0; i < children.length; i++) {
                const childName = (children[i].localName || children[i].tagName.split(':').pop()).toLowerCase();
                // pain.001 has CstmrCdtTrfInitn (Customer Credit Transfer Initiation)
                if (childName === 'cstmrcdttrfinitn') return 'pain.001';
                // pain.008 has CstmrDrctDbtInitn (Customer Direct Debit Initiation)
                if (childName === 'cstmrdrctdbtinitn') return 'pain.008';
                // pacs.008 has FIToFICstmrCdtTrf (FI to FI Customer Credit Transfer)
                if (childName === 'fitoficstmrcdttrf') return 'pacs.008';
                // pacs.009 has FICdtTrf (Financial Institution Credit Transfer)
                if (childName === 'ficdttrf') return 'pacs.009';
                // pacs.004 has PmtRtr (Payment Return)
                if (childName === 'pmtrtr') return 'pacs.004';
            }
        }

        return 'MXUNKNOWN';
    }

    // Parse MX message
    parse(content) {
        try {
            console.log('MX parser: starting parse');
            const parser = new DOMParser();
            const doc = parser.parseFromString(content, 'application/xml');
            console.log('MX parser: document created');

            // Check for parsing errors
            const parserError = doc.querySelector('parsererror');
            if (parserError) {
                console.error('MX parser: XML parsing error:', parserError.textContent);
                throw new Error('XML parsing failed');
            }

            const messageType = this.getMessageType(doc);
            console.log('MX parser: detected message type:', messageType);

            const parsedData = this.extractTransactionData(doc, messageType);
            console.log('MX parser: extracted data:', parsedData);

            return {
                id: this.generateId(),
                type: messageType,
                format: 'MX',
                raw: content,
                document: doc,
                parsed: parsedData,
                parsedAt: new Date().toISOString()
            };
        } catch (e) {
            console.error('MX Parse error:', e);
            return null;
        }
    }

    // Extract transaction data from MX document
    extractTransactionData(doc, messageType) {
        const data = {
            messageId: '',
            creationDate: '',
            amount: null,
            currency: null,
            valueDate: null,
            source: null,
            beneficiary: null,
            intermediaries: [],
            paymentInfo: {}
        };

        // Extract group header info
        const grpHdr = this.getElement(doc, 'GrpHdr');
        if (grpHdr) {
            data.messageId = this.getElementText(grpHdr, 'MsgId');
            data.creationDate = this.getElementText(grpHdr, 'CreDtTm');
        }

        // Handle different message types
        if (messageType === 'pain.001') {
            this.extractPain001Data(doc, data);
        } else if (messageType === 'pacs.008') {
            this.extractPacs008Data(doc, data);
        } else if (messageType === 'pacs.009') {
            this.extractPacs009Data(doc, data);
        }

        // Build transaction chain
        data.chain = this.buildChain(data);

        return data;
    }

    // Extract Pain.001 specific data
    extractPain001Data(doc, data) {
        const pmtInf = this.getElement(doc, 'PmtInf');
        if (!pmtInf) return;

        // Payment info
        data.paymentInfo = {
            paymentMethod: this.getElementText(pmtInf, 'PmtMtd'),
            requestedExecutionDate: this.getElementText(pmtInf, 'ReqdExctnDt')
        };

        // Debitor (source)
        const dbtr = this.getElement(pmtInf, 'Dbtr');
        if (dbtr) {
            data.source = this.extractParty(dbtr, 'Dbtr');
        }

        // Debitor Agent
        const dbtrAgt = this.getElement(pmtInf, 'DbtrAgt');
        if (dbtrAgt) {
            data.intermediaries.push({
                ...this.extractAgent(dbtrAgt, 'DbtrAgt'),
                role: 'intermediary',
                type: 'debtor_agent'
            });
        }

        // Credit Transfer Transaction Information
        const cdtTrfTxInf = this.getElement(pmtInf, 'CdtTrfTxInf');
        if (cdtTrfTxInf) {
            // Amount
            const amt = this.getElement(cdtTrfTxInf, 'Amt');
            if (amt) {
                const instdAmt = amt.querySelector('InstdAmt');
                if (instdAmt) {
                    data.amount = parseFloat(instdAmt.textContent);
                    data.currency = instdAmt.getAttribute('Ccy');
                }
            }

            // Creditor (beneficiary)
            const cdtr = this.getElement(cdtTrfTxInf, 'Cdtr');
            if (cdtr) {
                data.beneficiary = this.extractParty(cdtr, 'Cdtr');
            }

            // Creditor Agent
            const cdtrAgt = this.getElement(cdtTrfTxInf, 'CdtrAgt');
            if (cdtrAgt) {
                data.intermediaries.push({
                    ...this.extractAgent(cdtrAgt, 'CdtrAgt'),
                    role: 'intermediary',
                    type: 'creditor_agent'
                });
            }

            // Intermediary Agent (check for IntrmyAgt1, IntrmyAgt2, IntrmyAgt3)
            for (let i = 1; i <= 3; i++) {
                const intrmyAgt = this.getElement(cdtTrfTxInf, `IntrmyAgt${i}`);
                if (intrmyAgt) {
                    data.intermediaries.push({
                        ...this.extractAgent(intrmyAgt, `IntrmyAgt${i}`),
                        role: 'intermediary',
                        type: 'intermediary_agent'
                    });
                }
            }
        }
    }

    // Extract Pacs.008 specific data (FIToFICustomerCreditTransfer)
    extractPacs008Data(doc, data) {
        const cdtTrf = this.getElement(doc, 'CdtTrfTxInf') || this.getElement(doc, 'FIToFICstmrCdtTrf');
        if (!cdtTrf) return;

        // Get all credit transfer transactions
        const txElements = doc.querySelectorAll('CdtTrfTxInf');

        if (txElements.length > 0) {
            const tx = txElements[0]; // Take first transaction

            // Amount
            const intrBkSttlmAmt = this.getElement(tx, 'IntrBkSttlmAmt');
            if (intrBkSttlmAmt) {
                data.amount = parseFloat(intrBkSttlmAmt.textContent);
                data.currency = intrBkSttlmAmt.getAttribute('Ccy');
            }

            // Settlement Date
            data.valueDate = this.getElementText(tx, 'IntrBkSttlmDt');

            // Debitor (source)
            const dbtr = this.getElement(tx, 'Dbtr');
            if (dbtr) {
                data.source = this.extractParty(dbtr, 'Dbtr');
            }

            // Debitor Agent
            const dbtrAgt = this.getElement(tx, 'DbtrAgt');
            if (dbtrAgt) {
                data.intermediaries.push({
                    ...this.extractAgent(dbtrAgt, 'DbtrAgt'),
                    role: 'intermediary',
                    type: 'debtor_agent'
                });
            }

            // Creditor (beneficiary)
            const cdtr = this.getElement(tx, 'Cdtr');
            if (cdtr) {
                data.beneficiary = this.extractParty(cdtr, 'Cdtr');
            }

            // Creditor Agent
            const cdtrAgt = this.getElement(tx, 'CdtrAgt');
            if (cdtrAgt) {
                data.intermediaries.push({
                    ...this.extractAgent(cdtrAgt, 'CdtrAgt'),
                    role: 'intermediary',
                    type: 'creditor_agent'
                });
            }

            // Intermediary Agents
            for (let i = 1; i <= 3; i++) {
                const intrmyAgt = this.getElement(tx, `IntrmyAgt${i}`);
                if (intrmyAgt) {
                    data.intermediaries.push({
                        ...this.extractAgent(intrmyAgt, `IntrmyAgt${i}`),
                        role: 'intermediary',
                        type: 'intermediary_agent'
                    });
                }
            }

            // Previous Instructing Agents (chain)
            const prvsInstgAgt = this.getElement(tx, 'PrvsInstgAgt1');
            if (prvsInstgAgt) {
                data.intermediaries.push({
                    ...this.extractAgent(prvsInstgAgt, 'PrvsInstgAgt'),
                    role: 'intermediary',
                    type: 'previous_instructing_agent'
                });
            }
        }
    }

    // Extract Pacs.009 specific data (FinancialInstitutionCreditTransfer)
    extractPacs009Data(doc, data) {
        const cdtTrf = this.getElement(doc, 'CdtTrfTxInf');
        if (!cdtTrf) return;

        // Amount
        const intrBkSttlmAmt = this.getElement(cdtTrf, 'IntrBkSttlmAmt');
        if (intrBkSttlmAmt) {
            data.amount = parseFloat(intrBkSttlmAmt.textContent);
            data.currency = intrBkSttlmAmt.getAttribute('Ccy');
        }

        // Settlement Date
        data.valueDate = this.getElementText(cdtTrf, 'IntrBkSttlmDt');

        // Debitor Agent (source institution)
        const dbtrAgt = this.getElement(cdtTrf, 'DbtrAgt');
        if (dbtrAgt) {
            data.source = {
                ...this.extractAgent(dbtrAgt, 'DbtrAgt'),
                role: 'source',
                type: 'debtor_agent'
            };
        }

        // Creditor Agent (beneficiary institution)
        const cdtrAgt = this.getElement(cdtTrf, 'CdtrAgt');
        if (cdtrAgt) {
            data.beneficiary = {
                ...this.extractAgent(cdtrAgt, 'CdtrAgt'),
                role: 'beneficiary',
                type: 'creditor_agent'
            };
        }

        // Intermediary Agents
        for (let i = 1; i <= 3; i++) {
            const intrmyAgt = this.getElement(cdtTrf, `IntrmyAgt${i}`);
            if (intrmyAgt) {
                data.intermediaries.push({
                    ...this.extractAgent(intrmyAgt, `IntrmyAgt${i}`),
                    role: 'intermediary',
                    type: 'intermediary_agent'
                });
            }
        }
    }

    // Extract party information
    extractParty(element, partyType) {
        const party = {
            name: '',
            bic: '',
            account: '',
            country: '',
            address: '',
            role: partyType.toLowerCase().includes('cdtr') ? 'beneficiary' :
                  partyType.toLowerCase().includes('dbtr') ? 'source' : 'intermediary',
            type: partyType.toLowerCase()
        };

        // Name - try Nm or CtgyDtls
        party.name = this.getElementText(element, 'Nm') ||
                     this.getElementText(element, 'CtgyDtls') ||
                     this.getElementText(element, 'Id');

        // Address
        const pstlAdr = this.getElement(element, 'PstlAdr');
        if (pstlAdr) {
            const addressLines = [];
            const adrLine = pstlAdr.querySelectorAll('AdrLine');
            adrLine.forEach(line => {
                if (line.textContent) addressLines.push(line.textContent);
            });
            party.address = addressLines.join(', ');

            // Country from address
            party.country = this.getElementText(pstlAdr, 'Ctry');
        }

        // Organization ID / BIC
        const id = this.getElement(element, 'Id');
        if (id) {
            const orgId = this.getElement(id, 'OrgId');
            if (orgId) {
                const bic = this.getElementText(orgId, 'BICFI') ||
                           this.getElementText(orgId, 'AnyBIC');
                if (bic) {
                    party.bic = bic;
                    if (!party.country) {
                        party.country = bic.substring(4, 6);
                    }
                }
            }

            const prvId = this.getElement(id, 'PrvtId');
            if (prvId) {
                const othr = this.getElement(prvId, 'Othr');
                if (othr) {
                    party.account = this.getElementText(othr, 'Id');
                }
            }
        }

        // Account
        const acct = this.getElement(element, 'Acct');
        if (acct) {
            const id = this.getElement(acct, 'Id');
            if (id) {
                party.account = this.getElementText(id, 'IBAN') ||
                               this.getElementText(id, 'Othr');
            }
        }

        return party;
    }

    // Extract agent information (financial institution)
    extractAgent(element, agentType) {
        const agent = {
            name: '',
            bic: '',
            account: '',
            country: '',
            address: '',
            role: 'intermediary',
            type: agentType.toLowerCase()
        };

        // Financial Institution Identification
        const finInstnId = this.getElement(element, 'FinInstnId');
        if (finInstnId) {
            agent.bic = this.getElementText(finInstnId, 'BICFI') ||
                       this.getElementText(finInstnId, 'BIC') ||
                       this.getElementText(finInstnId, 'AnyBIC');

            // Name
            agent.name = this.getElementText(finInstnId, 'Nm');

            // Other ID
            const othr = this.getElement(finInstnId, 'Othr');
            if (othr) {
                agent.account = this.getElementText(othr, 'Id');
            }

            // Extract country from BIC
            if (agent.bic && agent.bic.length >= 6) {
                agent.country = agent.bic.substring(4, 6);
            }

            // Postal Address
            const pstlAdr = this.getElement(finInstnId, 'PstlAdr');
            if (pstlAdr) {
                const addressLines = [];
                const adrLine = pstlAdr.querySelectorAll('AdrLine');
                adrLine.forEach(line => {
                    if (line.textContent) addressLines.push(line.textContent);
                });
                agent.address = addressLines.join(', ');

                if (!agent.country) {
                    agent.country = this.getElementText(pstlAdr, 'Ctry');
                }
            }
        }

        // Branch And Financial Institution Identification
        const brnchId = this.getElement(element, 'BrnchId');
        if (brnchId) {
            if (!agent.name) {
                agent.name = this.getElementText(brnchId, 'Nm');
            }
        }

        return agent;
    }

    // Helper to get element by tag name (case-insensitive, namespace-aware)
    getElement(parent, tagName) {
        if (!parent) return null;

        // First try direct getElementsByTagName (works for same-namespace elements)
        const elements = parent.getElementsByTagName(tagName);
        if (elements.length > 0) {
            return elements[0];
        }

        // Fallback: iterate all children and check local name (handles namespaces)
        const allElements = parent.getElementsByTagName('*');
        const tagNameLower = tagName.toLowerCase();
        for (let i = 0; i < allElements.length; i++) {
            const el = allElements[i];
            // Get local name (without namespace prefix)
            const localName = el.localName || el.tagName.split(':').pop();
            if (localName.toLowerCase() === tagNameLower) {
                return el;
            }
        }
        return null;
    }

    // Helper to get element text content
    getElementText(parent, tagName) {
        const element = this.getElement(parent, tagName);
        return element ? element.textContent.trim() : '';
    }

    // Build transaction chain
    buildChain(data) {
        const chain = [];

        if (data.source) {
            chain.push(data.source);
        }

        if (data.intermediaries && data.intermediaries.length > 0) {
            chain.push(...data.intermediaries);
        }

        if (data.beneficiary) {
            chain.push(data.beneficiary);
        }

        return chain;
    }

    // Generate unique ID
    generateId() {
        return `mx_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }
}