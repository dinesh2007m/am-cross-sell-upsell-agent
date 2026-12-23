<div align="center">

# GrowthPilot AI

### Intelligent Sales Opportunity Platform

An AI-powered assistant designed to help Account Managers find relevant cross-sell and upsell opportunities among existing customers.

`AM_CROSS_SELL_UPSELL_AGENT`

</div>

## Contents

- [About the Product](#about-the-product)
- [Problem and Solution](#problem-and-solution)
- [How It Works](#how-it-works)
- [Features](#features)
- [System Architecture](#system-architecture)
- [Recommendation Logic](#recommendation-logic)
- [Application Screens](#application-screens)
- [Technology Stack](#technology-stack)
- [Security and Responsible Use](#security-and-responsible-use)
- [Team](#team)
- [Roadmap](#roadmap)
- [Future Scope](#future-scope)
- [Contributing](#contributing)

## About the Product

GrowthPilot AI is designed for **Account Managers** who look after existing customers. It aims to bring account information together, point out where a customer may benefit from an additional or higher-tier product, explain why, and prepare an outreach email for the manager to review.

## Problem and Solution

| The problem | The solution |
|---|---|
| Account Managers handle many customers. | A prioritised queue of opportunities to review. |
| Product and usage information may be spread across sources. | One account view combining the relevant data. |
| Relevant cross-sell and upsell opportunities are hard to spot. | Recommendations with a plain-language reason. |
| Writing tailored outreach takes effort. | An editable email draft for each opportunity. |

## How It Works

**OBSERVE → REASON → DECIDE → ACT**

| Stage | What the agent does by design |
|---|---|
| **Observe** | Collect customer and account data, product entitlements, usage telemetry and the product catalogue. |
| **Reason** | Compare what a customer owns and uses with what is available and suitable. |
| **Decide** | Select and prioritise eligible opportunities, or recommend nothing. |
| **Act** | Add the opportunity to the queue and draft an email for the Account Manager to review. |

## Features

| Feature | Description |
|---|---|
| Upsell Opportunity Queue | List of upsell and cross-sell opportunities awaiting review |
| Account Detail Dashboard | Account profile, entitlements, usage and product gaps |
| AI Recommendation Engine | Suggests opportunities and explains each one |
| Outreach Draft Preview | Shows the suggested email before any action |
| Approve, Edit, Discard | Gives the Account Manager control of every draft |
| Human approval | No outreach email is sent without explicit approval |

## System Architecture

System design. Dashed lines mark external integrations.

```mermaid
flowchart TD
    subgraph Inputs["Input data"]
        A["Customer and account data"]
        B["Product entitlement data"]
        C["Usage telemetry"]
        D["Product catalogue"]
    end

    E["Data processing (Python, Pandas)"]
    F["AI recommendation engine"]
    G["Backend API (FastAPI)"]
    H[("SQLite database")]
    I["Dashboard (React, Tailwind CSS)"]
    J{"Account Manager review"}
    K["Email service"]
    L["CRM system"]
    M["Discarded"]

    A --> E
    B --> E
    C --> E
    D --> E
    E --> F
    F --> G
    G <--> H
    G <--> I
    I --> J
    J -->|Edit| I
    J -->|Discard| M
    J -.->|Approve| K
    J -.->|Record outcome| L
```

- **Data processing** cleans and combines the four inputs for each account.
- **Recommendation engine** identifies opportunities and prepares the reasons behind them.
- **Backend API** connects the engine, database and dashboard.
- **Account Manager review** is the control point before anything leaves the system.

## Recommendation Logic

| Concept | Meaning | Illustrative example |
|---|---|---|
| **Cross-sell** | A different, complementary product | A customer with a core product is offered a suitable add-on |
| **Upsell** | A higher tier or more capacity of a current product | A customer nearing a licence limit is offered a larger plan |
| **Product gap analysis** | Catalogue products the customer does not yet hold | Used as a list of candidates only |

A missing product is **not** automatically a recommendation. Each candidate must pass these checks:

1. **Eligibility:** the customer qualifies for the product.
2. **Compatibility:** it works with what the customer already has.
3. **Relevance:** account and usage data suggest a real need.
4. **Business rules:** for example, excluding products already owned.
5. **Explanation:** the reason can be stated clearly to the Account Manager.

## Application Screens

The platform is designed around three main screens.

| Screen | What it shows | What the user can do |
|---|---|---|
| **1. Opportunity Queue** | Accounts with suggested opportunities, their type, priority and review status | Browse the queue and open an account |
| **2. Account Details** | Account information, entitlements, usage, product gaps and the reason for each recommendation | Check the evidence behind a suggestion |
| **3. Outreach Draft Preview** | The suggested email subject and message | **Approve**, **Edit** or **Discard** the draft |

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React, Tailwind CSS |
| Backend | Python, FastAPI |
| Data processing | Pandas |
| Database | SQLite |
| Version control | GitHub |

## Security and Responsible Use

The design includes these controls:

- Keep credentials and API keys out of the repository.
- Validate input data before processing.
- Restrict access to customer information by user role.
- Require human approval before any email is sent.
- Use only sample or anonymised data during development.

## Team

| Member | Responsibility |
|---|---|
| **Dinesh** | Frontend and UI Design |
| **Deeksha** | Data Sources and Data Processing |
| **Deepa** | Recommendation Logic and Workflow |
| **Sabari** | Backend and System Architecture |
| **Yuvanraj** | CRM/Email Workflow, Testing and Presentation |
| **Anish** | Problem Understanding and Business Analysis |

## Roadmap

- [ ] **Phase 1, Definition:** finalise requirements, data fields and business rules
- [ ] **Phase 2, Data:** prepare sample data and the processing pipeline
- [ ] **Phase 3, Logic and backend:** build recommendation logic, database and API
- [ ] **Phase 4, Frontend:** build the three screens
- [ ] **Phase 5, Workflow:** add drafting with Approve, Edit and Discard
- [ ] **Phase 6, Validation:** integrate, test and prepare the demonstration

## Future Scope

- CRM integration
- Email service integration
- Multi-tenant SaaS architecture
- Opportunity and outcome analytics
- Recommendations that learn from Account Manager feedback

## Contributing

1. Create a branch from the default branch, such as `feature/short-description`.
2. Make focused changes with clear commit messages.
3. Open a pull request describing what changed and how it was checked.
4. Get a teammate’s review before merging.

Never commit secrets or real customer data.
