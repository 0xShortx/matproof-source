---
title: "EU AI Act — General-Purpose AI Model Obligations (Article 53)"
source: "Regulation (EU) 2024/1689"
articles: "53, Annex XI, Annex XII"
framework: "ai-act"
category: "regulation"
---

# Article 53 — Obligations for Providers of General-Purpose AI Models

Article 53 of Regulation (EU) 2024/1689 imposes baseline obligations on providers of general-purpose AI (GPAI) models. These obligations apply from **2 August 2025** (Article 113(b)).

## Definition

A **general-purpose AI model** is an AI model, including where such an AI model is trained with a large amount of data using self-supervision at scale, that displays significant generality and is capable of competently performing a wide range of distinct tasks regardless of the way the model is placed on the market and that can be integrated into a variety of downstream systems or applications.

## Four core obligations

Article 53(1): Providers of general-purpose AI models shall:

(a) **Draw up and keep up-to-date the technical documentation of the model**, including its training and testing process and the results of its evaluation, which shall contain, at a minimum, the information set out in **Annex XI** for the purpose of providing it, upon request, to the AI Office and the national competent authorities;

(b) **Draw up, keep up-to-date and make available information and documentation to providers of AI systems who intend to integrate the general-purpose AI model into their AI systems**. Without prejudice to the need to observe and protect intellectual property rights and confidential business information or trade secrets in accordance with Union and national law, the information and documentation shall:

  (i) Enable providers of AI systems to have a good understanding of the capabilities and limitations of the general-purpose AI model and to comply with their obligations pursuant to this Regulation; and

  (ii) Contain, at a minimum, the elements set out in **Annex XII**.

(c) **Put in place a policy to comply with Union law on copyright and related rights**, and in particular to identify and comply with, including through state-of-the-art technologies, a reservation of rights expressed pursuant to Article 4(3) of Directive (EU) 2019/790;

(d) **Draw up and make publicly available a sufficiently detailed summary about the content used for training of the general-purpose AI model**, according to a template provided by the AI Office.

## Annex XI — Technical documentation for GPAI

The technical documentation referred to in Article 53(1)(a) shall contain:

### Section 1 — Information about the general-purpose AI model

1. A general description, including:
   - The tasks the model is intended to perform and the type and nature of AI systems it can be integrated into;
   - The acceptable use policies applicable;
   - The date of release and methods of distribution;
   - The architecture and number of parameters;
   - The modality (e.g., text, image) and format of inputs and outputs;
   - The licence.

2. A detailed description of the elements of the model and information for its development, including:
   - The technical means required for the general-purpose AI model to be integrated into AI systems (e.g. instructions for use, infrastructure, tools);
   - The design specifications of the model and training process, including training methodologies and techniques, the key design choices including the rationale and assumptions made;
   - Information on the data used for training, testing and validation, where applicable, including the type and provenance of data and curation methodologies (e.g. cleaning, filtering);
   - The computational resources used to train the model, the training time, and other relevant details related to the training;
   - Known or estimated energy consumption of the model.

### Section 2 — Additional information for systemic-risk models

Models classified as having systemic risk under Article 51 must provide additional documentation per Annex XI Section 2 — see also Article 55.

## Annex XII — Information for downstream providers

The information and documentation referred to in Article 53(1)(b) shall contain at least:

1. A general description of the general-purpose AI model including:
   - The tasks the model is intended to perform and the type and nature of AI systems into which it can be integrated;
   - The acceptable use policies applicable;
   - The date of release and methods of distribution;
   - How the model interacts, or can be used to interact, with hardware or software that is not part of the model itself;
   - The versions of the relevant software related to the use of the general-purpose AI model;
   - The architecture and number of parameters;
   - The modality (e.g., text, image) and format of inputs and outputs;
   - The licence for the model.

2. A description of the elements of the model and of the process for its development, including:
   - The technical means required for the general-purpose AI model to be integrated into AI systems;
   - The modality (e.g., text, image, etc.) and format of the inputs and outputs and their maximum size (e.g., context window length, etc.);
   - Information on the data used for training, testing and validation, where applicable, including the type and provenance of data and curation methodologies.

## Open-source carve-out

Article 53(2): The obligations set out in points (a) and (b) of Article 53(1) shall not apply to providers of AI models that are released under a **free and open-source licence** that allows for the access, usage, modification, and distribution of the model, and whose parameters, including the weights, the information on the model architecture, and the information on model usage, are made publicly available. This exception shall not apply to general-purpose AI models with systemic risks.

The obligations in points (c) and (d) — copyright policy and training-content summary — **apply to all GPAI providers including open-source**.
