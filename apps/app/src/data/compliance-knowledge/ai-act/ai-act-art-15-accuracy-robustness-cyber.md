---
title: "EU AI Act — Accuracy, Robustness and Cybersecurity (Article 15)"
source: "Regulation (EU) 2024/1689"
articles: "15"
framework: "ai-act"
category: "regulation"
---

# Article 15 — Accuracy, Robustness and Cybersecurity

Article 15 of Regulation (EU) 2024/1689 requires that high-risk AI systems be designed and developed in such a way that they achieve an appropriate level of accuracy, robustness, and cybersecurity, and that they perform consistently in those respects throughout their lifecycle.

## Appropriate level

Article 15(1): High-risk AI systems shall be designed and developed in such a way that they achieve an appropriate level of accuracy, robustness, and cybersecurity, and that they perform consistently in those respects throughout their lifecycle.

Article 15(2): To address the technical aspects of how to measure the appropriate levels of accuracy and robustness set out in paragraph 1 and any other relevant performance metrics, the Commission shall, in cooperation with relevant stakeholders and organisations such as metrology and benchmarking authorities, encourage as appropriate the development of benchmarks and measurement methodologies.

## Accuracy

Article 15(3): The levels of accuracy and the relevant accuracy metrics of high-risk AI systems shall be declared in the accompanying **instructions of use**.

The provider must define what "accurate" means for the specific intended purpose (precision, recall, F1, AUC, calibration, etc.) and disclose the performance levels actually achieved during testing against the metrics that are appropriate for that purpose.

## Robustness

Article 15(4): High-risk AI systems shall be as resilient as possible regarding errors, faults or inconsistencies that may occur within the system or the environment in which the system operates, in particular due to their interaction with natural persons or other systems. Technical and organisational measures shall be taken in this regard.

The robustness of high-risk AI systems may be achieved through technical redundancy solutions, which may include backup or fail-safe plans.

High-risk AI systems that continue to learn after being placed on the market or put into service shall be developed in such a way as to eliminate or reduce as far as possible the risk of possibly biased outputs influencing input for future operations (**feedback loops**), and as to ensure that any such feedback loops are duly addressed with appropriate mitigation measures.

## Cybersecurity

Article 15(5): High-risk AI systems shall be resilient against attempts by unauthorised third parties to alter their use, outputs or performance by exploiting system vulnerabilities.

The technical solutions aimed at ensuring the cybersecurity of high-risk AI systems shall be appropriate to the relevant circumstances and the risks.

The technical solutions to address AI-specific vulnerabilities shall include, where appropriate, measures to prevent, detect, respond to, resolve and control for:

- **Data poisoning attacks** — attacks trying to manipulate the training dataset;

- **Model poisoning attacks** — attacks trying to manipulate pre-trained components used in training;

- **Model evasion attacks** — inputs designed to cause the model to make a mistake;

- **Confidentiality attacks** — attacks designed to extract sensitive information from the model;

- **Model flaws** — vulnerabilities arising from architecture, training procedure, or deployment configuration.

## Performance disclosure in instructions for use

Per Article 13(3)(b)(ii), the level of accuracy (including its metrics), robustness and cybersecurity against which the high-risk AI system has been tested and validated, and which can be expected, must be declared in the instructions for use, together with any known and foreseeable circumstances that may have an impact on that expected level.

Performance may be unequal across subgroups. Per Article 13(3)(b)(v), where appropriate, the performance regarding specific persons or groups of persons on which the system is intended to be used must be disclosed.
