# Learn SWIFT & AML - Educational Transaction Analyzer

An interactive educational tool for learning about SWIFT messaging, international payments, and Anti-Money Laundering (AML) risk detection.

![License](https://img.shields.io/badge/license-MIT-blue.svg)

## What This App Does

This browser-based application helps you understand how international financial transactions work by:

- **Visualizing payment flows** - See how money moves from source to beneficiary through intermediary banks
- **Parsing SWIFT messages** - Learn ISO 20022 message formats (pain.001, pacs.008, pacs.009)
- **Detecting AML risks** - Understand common money laundering patterns and red flags
- **Teaching compliance** - Learn how financial institutions assess transaction risk

## Live Demo

Open `index.html` in a web server (see Quick Start below) or visit the hosted version.

## Quick Start

```bash
# Clone the repository
git clone https://github.com/ngerald51/swift-aml-analyzer.git
cd swift-aml-analyzer

# Start a local server (required for ES modules)
python3 -m http.server 8080

# Open in browser
open http://localhost:8080
```

> **Note:** You need a local server because browsers block ES modules from `file://` URLs due to CORS restrictions.

## Features

### 🔍 Topology View
Visual D3.js graph showing:
- **Source (Debtor)** - Who initiates the payment (green)
- **Intermediaries** - Banks routing the payment (blue)
- **Beneficiary (Creditor)** - Who receives the payment (red)
- **Risk paths** - High-risk connections highlighted

### 📋 List View
Tabular view of all transactions with sortable columns showing message type, amount, parties, and risk scores.

### 🎓 Learn View
Built-in educational content covering:
- What is SWIFT and how it works
- ISO 20022 message type explanations
- AML risk factors and red flags
- Risk scoring methodology

### 📁 Supported Message Formats

| Type | Description | Use Case |
|------|-------------|----------|
| **pain.001** | Customer Credit Transfer Initiation | Corporate payroll, supplier payments |
| **pacs.008** | FI to FI Customer Credit Transfer | International wire transfers |
| **pacs.009** | Financial Institution Credit Transfer | Interbank settlements |
| **MT103** | Single Customer Credit Transfer | Traditional SWIFT MT messages |

## Project Structure

```
swift-aml-analyzer/
├── index.html              # Main HTML file
├── css/
│   └── styles.css          # Application styles
├── js/
│   ├── app.js              # Main application logic
│   ├── mx-parser.js        # ISO 20022 XML message parser
│   ├── mt-parser.js        # SWIFT MT message parser
│   ├── aml-detector.js     # Risk detection engine
│   ├── topology-view.js    # D3.js visualization
│   ├── storage.js          # LocalStorage persistence
│   └── samples.js          # Sample message data
└── samples/                # Example XML/TXT files
    ├── Pain001_normal.xml
    ├── Pacs008_rapid.xml
    └── ...
```

## How It Works

### Message Parsing

1. **Upload** a SWIFT message file (XML or text format)
2. **Parser detection** - Automatically identifies MT vs MX format
3. **Data extraction** - Pulls out parties, amounts, dates, and routing info
4. **Risk analysis** - Runs AML detection algorithms
5. **Visualization** - Renders the transaction topology

### Risk Detection

The app detects several AML risk patterns:

- **Structuring** - Amounts just below reporting thresholds (e.g., $9,999)
- **Rapid Movement** - Funds moving through 3+ jurisdictions
- **Round-Tripping** - Funds leaving and returning to the same country
- **Nested Intermediaries** - Excessive correspondent banks (3+)
- **High-Risk Jurisdictions** - Countries on watch lists
- **Sanctioned Countries** - Countries under international sanctions

### Scoring System

Risk scores are calculated using weighted factors:

| Risk Factor | Weight | Severity |
|-------------|--------|----------|
| Structuring | 30 pts | High (1.5x) |
| Sanctioned Jurisdiction | 50 pts | Critical (2x) |
| Rapid Movement | 25 pts | High (1.5x) |
| Round-Tripping | 35 pts | Critical (2x) |
| Nested Intermediaries | 15 pts | Medium (1x) |

**Risk Levels:**
- 0-19: Minimal
- 20-39: Low
- 40-59: Medium
- 60-79: High
- 80+: Critical

## Technologies Used

- **Vanilla JavaScript (ES6+)** - No frameworks required
- **D3.js v7** - Topology graph visualization
- **LZ-String** - Optional localStorage compression
- **CSS3** - Modern styling with CSS variables
- **DOMParser API** - Native XML parsing

## Sample Data

The app includes sample messages demonstrating various scenarios:

- **Normal payment** - Standard pain.001 with low risk
- **Rapid movement** - Payment through 4 countries (high risk)
- **Structuring** - Amount just below $10,000 threshold
- **High-risk jurisdiction** - Payment involving sanctioned countries
- **Round-tripping** - Funds leaving and returning to same country

Click "📖 Load Sample Messages" to load them all at once.

## Browser Compatibility

Works in all modern browsers:
- Chrome/Edge 80+
- Firefox 75+
- Safari 13+

## Development

### Local Development

```bash
# Start Python HTTP server
python3 -m http.server 8080

# Or use Node.js
npx serve -p 8080

# Or use PHP
php -S localhost:8080
```

### Adding New Message Types

To add support for new ISO 20022 messages:

1. Add detection logic in `mx-parser.js` `getMessageType()`
2. Create extraction method (e.g., `extractPacs004Data()`)
3. Update UI labels in `app.js` `getMessageTypeLabel()`

### Adding New Risk Rules

1. Add detection method in `aml-detector.js`
2. Add weight configuration in constructor
3. Call from `analyze()` method

## Learning Resources

The app teaches about:

- **SWIFT Network** - History, purpose, and scope
- **ISO 20022** - Modern financial messaging standard
- **Correspondent Banking** - How banks move money internationally
- **AML Compliance** - Regulatory frameworks and requirements
- **Transaction Monitoring** - How banks detect suspicious activity

## License

MIT License - Feel free to use for educational purposes.

## Contributing

This is an educational project. Suggestions and improvements welcome!

## Questions?

Open an issue on GitHub for bugs or feature requests.

---

**Happy Learning! 🎓**

*This tool is for educational purposes only. It demonstrates concepts used in financial compliance but should not be used for actual regulatory compliance decisions.*
