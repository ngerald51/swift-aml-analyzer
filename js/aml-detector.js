// AML Risk Detection Engine
export class AMLDetector {
    constructor(settings = {}) {
        this.structuringThreshold = settings.structuringThreshold || 10000;
        this.highRiskCountries = new Set(settings.highRiskCountries || ['IR', 'KP', 'AF', 'SY', 'MM', 'BY', 'RU']);
        this.sanctionedCountries = new Set(['IR', 'KP', 'SY', 'MM']);

        // Risk weights
        this.riskWeights = {
            structuring: 30,
            rapidMovement: 25,
            roundTripping: 35,
            highRiskJurisdiction: 20,
            sanctionedJurisdiction: 50,
            nestedIntermediary: 15,
            mismatchedEntity: 25,
            largeAmount: 10
        };
    }

    // Analyze single transaction
    analyze(transaction) {
        const flags = [];
        const data = transaction.parsed;

        if (!data) {
            return {
                score: 0,
                level: 'unknown',
                flags: [],
                summary: 'Unable to analyze transaction'
            };
        }

        // Check structuring
        const structuringCheck = this.checkStructuring(data);
        if (structuringCheck.triggered) {
            flags.push({
                type: 'structuring',
                severity: 'high',
                description: structuringCheck.description,
                weight: this.riskWeights.structuring
            });
        }

        // Check jurisdiction risk
        const jurisdictionCheck = this.checkJurisdictions(data);
        if (jurisdictionCheck.triggered) {
            flags.push(...jurisdictionCheck.flags);
        }

        // Check for rapid movement (multiple jurisdictions in chain)
        const rapidCheck = this.checkRapidMovement(data);
        if (rapidCheck.triggered) {
            flags.push({
                type: 'rapid_movement',
                severity: rapidCheck.severity,
                description: rapidCheck.description,
                weight: this.riskWeights.rapidMovement
            });
        }

        // Check for round-tripping
        const roundTrippingCheck = this.checkRoundTripping(data);
        if (roundTrippingCheck.triggered) {
            flags.push({
                type: 'round_tripping',
                severity: 'critical',
                description: roundTrippingCheck.description,
                weight: this.riskWeights.roundTripping
            });
        }

        // Check for nested intermediaries
        const nestedCheck = this.checkNestedIntermediaries(data);
        if (nestedCheck.triggered) {
            flags.push({
                type: 'nested_intermediary',
                severity: nestedCheck.severity,
                description: nestedCheck.description,
                weight: this.riskWeights.nestedIntermediary
            });
        }

        // Check for mismatched entities
        const mismatchedCheck = this.checkMismatchedEntities(data);
        if (mismatchedCheck.triggered) {
            flags.push({
                type: 'mismatched_entity',
                severity: 'medium',
                description: mismatchedCheck.description,
                weight: this.riskWeights.mismatchedEntity
            });
        }

        // Calculate risk score
        const score = this.calculateRiskScore(flags);
        const level = this.getRiskLevel(score);

        return {
            score,
            level,
            flags,
            summary: this.generateSummary(flags, score),
            recommendations: this.generateRecommendations(flags)
        };
    }

    // Analyze multiple transactions for patterns
    analyzeBatch(transactions) {
        const results = transactions.map(t => this.analyze(t));

        // Look for patterns across transactions
        const patterns = this.detectPatterns(transactions, results);

        // Aggregate risk
        const totalScore = Math.max(...results.map(r => r.score));
        const allFlags = results.flatMap(r => r.flags);

        // Find common entities
        const entityFrequency = this.countEntityFrequency(transactions);
        const recurringFlags = this.findRecurringFlags(allFlags);

        return {
            individualResults: results,
            aggregateScore: totalScore,
            patterns,
            entityFrequency,
            recurringFlags,
            riskSummary: this.generateBatchSummary(transactions, results, patterns)
        };
    }

    // Check for structuring (amounts just below threshold)
    checkStructuring(data) {
        const amount = data.amount;
        const threshold = this.structuringThreshold;

        if (!amount || amount <= 0) {
            return { triggered: false };
        }

        // Check if amount is suspiciously close to threshold (90-99%)
        if (amount >= threshold * 0.9 && amount < threshold) {
            return {
                triggered: true,
                severity: 'high',
                description: `Amount $${amount.toLocaleString()} is within 10% of reporting threshold ($${threshold.toLocaleString()})`
            };
        }

        // Check for common structuring patterns
        const commonStructuring = [9000, 9500, 9900, 9999, 4999, 9995];
        if (commonStructuring.includes(Math.floor(amount))) {
            return {
                triggered: true,
                severity: 'high',
                description: `Amount $${amount.toLocaleString()} matches common structuring pattern`
            };
        }

        return { triggered: false };
    }

    // Check jurisdictions involved
    checkJurisdictions(data) {
        const flags = [];
        const chain = data.chain || [];
        const countries = new Set();

        chain.forEach(entity => {
            if (entity.country) {
                countries.add(entity.country.toUpperCase());
            }
        });

        // Check for sanctioned countries
        countries.forEach(country => {
            if (this.sanctionedCountries.has(country)) {
                flags.push({
                    type: 'sanctioned_jurisdiction',
                    severity: 'critical',
                    description: `Transaction involves sanctioned jurisdiction: ${country}`,
                    weight: this.riskWeights.sanctionedJurisdiction,
                    country
                });
            } else if (this.highRiskCountries.has(country)) {
                flags.push({
                    type: 'high_risk_jurisdiction',
                    severity: 'high',
                    description: `Transaction involves high-risk jurisdiction: ${country}`,
                    weight: this.riskWeights.highRiskJurisdiction,
                    country
                });
            }
        });

        return {
            triggered: flags.length > 0,
            flags
        };
    }

    // Check for rapid movement (multiple jurisdictions)
    checkRapidMovement(data) {
        const chain = data.chain || [];
        const countries = [];

        chain.forEach(entity => {
            if (entity.country) {
                countries.push(entity.country.toUpperCase());
            }
        });

        // Count unique countries
        const uniqueCountries = [...new Set(countries)];

        if (uniqueCountries.length >= 4) {
            return {
                triggered: true,
                severity: 'critical',
                description: `Rapid movement through ${uniqueCountries.length} jurisdictions: ${uniqueCountries.join(' → ')}`
            };
        } else if (uniqueCountries.length >= 3) {
            return {
                triggered: true,
                severity: 'high',
                description: `Movement through ${uniqueCountries.length} jurisdictions: ${uniqueCountries.join(' → ')}`
            };
        } else if (uniqueCountries.length >= 2) {
            return {
                triggered: true,
                severity: 'medium',
                description: `Cross-border transaction: ${uniqueCountries.join(' → ')}`
            };
        }

        return { triggered: false };
    }

    // Check for round-tripping (source and beneficiary in same country)
    checkRoundTripping(data) {
        const chain = data.chain || [];
        if (chain.length < 3) return { triggered: false };

        const source = chain[0];
        const beneficiary = chain[chain.length - 1];

        if (source.country && beneficiary.country) {
            const sourceCountry = source.country.toUpperCase();
            const beneficiaryCountry = beneficiary.country.toUpperCase();

            // Check if source and beneficiary are same but went through intermediaries
            if (sourceCountry === beneficiaryCountry) {
                const intermediateCountries = chain
                    .slice(1, -1)
                    .map(e => e.country?.toUpperCase())
                    .filter(Boolean);

                const uniqueIntermediaries = [...new Set(intermediateCountries)];

                if (uniqueIntermediaries.length > 0) {
                    // Check if transaction went abroad and came back
                    const wentAbroad = uniqueIntermediaries.some(c => c !== sourceCountry);
                    if (wentAbroad) {
                        return {
                            triggered: true,
                            description: `Round-tripping detected: Funds from ${sourceCountry} went through ${uniqueIntermediaries.join(', ')} and returned to ${beneficiaryCountry}`
                        };
                    }
                }
            }
        }

        return { triggered: false };
    }

    // Check for excessive nested intermediaries
    checkNestedIntermediaries(data) {
        const intermediaries = data.intermediaries || [];

        if (intermediaries.length >= 4) {
            return {
                triggered: true,
                severity: 'critical',
                description: `Excessive layering: ${intermediaries.length} intermediary institutions`
            };
        } else if (intermediaries.length >= 3) {
            return {
                triggered: true,
                severity: 'high',
                description: `Complex structure: ${intermediaries.length} intermediary institutions`
            };
        } else if (intermediaries.length >= 2) {
            return {
                triggered: true,
                severity: 'medium',
                description: `Multiple intermediaries: ${intermediaries.length} institutions`
            };
        }

        return { triggered: false };
    }

    // Check for mismatched entity information
    checkMismatchedEntities(data) {
        const issues = [];
        const chain = data.chain || [];

        // Check for entities with only partial information
        chain.forEach((entity, index) => {
            const role = index === 0 ? 'Source' :
                        index === chain.length - 1 ? 'Beneficiary' : 'Intermediary';

            if (!entity.name && !entity.bic) {
                issues.push(`${role} has no identifying information`);
            } else if (!entity.bic && entity.name) {
                // Entity has name but no BIC - might be suspicious
                if (index > 0 && index < chain.length - 1) {
                    issues.push(`${role} ${entity.name} has no BIC code`);
                }
            }

            // Check for shell company indicators in name
            if (entity.name) {
                const shellIndicators = ['holding', 'shell', 'anonymous', 'numbered', 'account'];
                const lowerName = entity.name.toLowerCase();
                shellIndicators.forEach(indicator => {
                    if (lowerName.includes(indicator)) {
                        issues.push(`${role} name contains "${indicator}"`);
                    }
                });
            }
        });

        if (issues.length > 0) {
            return {
                triggered: true,
                description: issues.join('; ')
            };
        }

        return { triggered: false };
    }

    // Calculate overall risk score
    calculateRiskScore(flags) {
        if (flags.length === 0) return 0;

        let score = 0;
        const severityMultiplier = {
            'low': 0.5,
            'medium': 1,
            'high': 1.5,
            'critical': 2
        };

        flags.forEach(flag => {
            const weight = flag.weight || 10;
            const multiplier = severityMultiplier[flag.severity] || 1;
            score += weight * multiplier;
        });

        // Cap at 100
        return Math.min(Math.round(score), 100);
    }

    // Get risk level from score
    getRiskLevel(score) {
        if (score >= 80) return 'critical';
        if (score >= 60) return 'high';
        if (score >= 40) return 'medium';
        if (score >= 20) return 'low';
        return 'minimal';
    }

    // Generate risk summary
    generateSummary(flags, score) {
        if (flags.length === 0) {
            return 'No AML risk factors identified';
        }

        const highPriority = flags.filter(f => f.severity === 'critical' || f.severity === 'high');
        const mediumPriority = flags.filter(f => f.severity === 'medium');

        let summary = `Risk Score: ${score}/100. `;

        if (highPriority.length > 0) {
            summary += `Critical/High Risk: ${highPriority.map(f => f.description).join('; ')}. `;
        }

        if (mediumPriority.length > 0) {
            summary += `Medium Risk: ${mediumPriority.map(f => f.description).join('; ')}`;
        }

        return summary;
    }

    // Generate recommendations
    generateRecommendations(flags) {
        const recommendations = [];

        if (flags.some(f => f.type === 'sanctioned_jurisdiction')) {
            recommendations.push('Immediate escalation required - sanctioned jurisdiction involved');
            recommendations.push('Freeze transaction pending compliance review');
        }

        if (flags.some(f => f.type === 'structuring')) {
            recommendations.push('Review for potential structuring across related transactions');
            recommendations.push('Check for linked transactions within 24-hour window');
        }

        if (flags.some(f => f.type === 'round_tripping')) {
            recommendations.push('Investigate business rationale for round-tripping pattern');
            recommendations.push('Review for potential VAT/carousel fraud');
        }

        if (flags.some(f => f.type === 'rapid_movement')) {
            recommendations.push('Verify legitimate commercial purpose for multi-jurisdictional routing');
        }

        if (flags.some(f => f.type === 'nested_intermediary')) {
            recommendations.push('Enhanced due diligence on all intermediary institutions');
        }

        if (recommendations.length === 0) {
            recommendations.push('Standard processing - no additional action required');
        }

        return recommendations;
    }

    // Detect patterns across multiple transactions
    detectPatterns(transactions, results) {
        const patterns = [];

        // Check for common entities across transactions
        const entityPairs = new Map();
        transactions.forEach((tx, idx) => {
            const source = tx.parsed?.source?.bic || tx.parsed?.source?.name;
            const beneficiary = tx.parsed?.beneficiary?.bic || tx.parsed?.beneficiary?.name;

            if (source && beneficiary) {
                const pair = `${source}|${beneficiary}`;
                entityPairs.set(pair, (entityPairs.get(pair) || 0) + 1);
            }
        });

        entityPairs.forEach((count, pair) => {
            if (count >= 3) {
                const [source, beneficiary] = pair.split('|');
                patterns.push({
                    type: 'frequent_pair',
                    description: `Source-beneficiary pair appears ${count} times`,
                    source,
                    beneficiary,
                    count
                });
            }
        });

        // Check for temporal clustering
        const dates = transactions
            .map(t => t.parsed?.valueDate)
            .filter(Boolean)
            .sort();

        if (dates.length >= 3) {
            // Check for multiple transactions on same day
            const dateCounts = {};
            dates.forEach(d => {
                dateCounts[d] = (dateCounts[d] || 0) + 1;
            });

            Object.entries(dateCounts).forEach(([date, count]) => {
                if (count >= 3) {
                    patterns.push({
                        type: 'temporal_clustering',
                        description: `${count} transactions on ${date}`,
                        date,
                        count
                    });
                }
            });
        }

        return patterns;
    }

    // Count frequency of entities
    countEntityFrequency(transactions) {
        const frequency = {};

        transactions.forEach(tx => {
            const chain = tx.parsed?.chain || [];
            chain.forEach(entity => {
                const key = entity.bic || entity.name;
                if (key) {
                    frequency[key] = (frequency[key] || 0) + 1;
                }
            });
        });

        return Object.entries(frequency)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 10);
    }

    // Find recurring flag types
    findRecurringFlags(flags) {
        const counts = {};
        flags.forEach(f => {
            counts[f.type] = (counts[f.type] || 0) + 1;
        });

        return Object.entries(counts)
            .filter(([_, count]) => count > 1)
            .sort((a, b) => b[1] - a[1]);
    }

    // Generate batch summary
    generateBatchSummary(transactions, results, patterns) {
        const highRiskCount = results.filter(r => r.level === 'high' || r.level === 'critical').length;
        const totalAmount = transactions.reduce((sum, t) => sum + (t.parsed?.amount || 0), 0);

        return {
            transactionCount: transactions.length,
            highRiskCount,
            averageRiskScore: Math.round(results.reduce((sum, r) => sum + r.score, 0) / results.length),
            totalAmount,
            patternsFound: patterns.length
        };
    }
}