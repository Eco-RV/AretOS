# Statement of Work: Aret OS (Instawards)

## 1. Project & Team Information

| Field | Value |
|---|---|
| Project Name | Aret OS |
| Builder / Team Name | Oswald Reid Villalobos |
| Primary Contact (Name + Email) | Oswald Reid Villalobos, osw2156@gmail.com |
| Ambassador Chapter | Daniela Henao |
| Ambassador Chapter Lead | Oswald Reid Villalobos |
| Date Submitted | 2026-12-08 |
| Suggested Sprint Start Date | 2026-12-15 |

Repository: https://github.com/Eco-RV/aret-os · Live demo: https://aret-os.vercel.app · Testnet contract: [`CBSYGBBY…QPVQLEH`](https://stellar.expert/explorer/testnet/contract/CBSYGBBYIKNUNUVZZXWMTKJHF42ASSLRP6IEZ3IU43JZQZA24QPVQLEH)

## 2. Instawards Overview & Intent

Aret OS was built during the Pura Vida Hackathon as a working testnet MVP: a weekly view that joins a developer's GitHub streak with their workouts, and sponsored challenges whose prizes sit in a Soroban escrow and pay out automatically when a verifier confirms the goal. This Instaward funds the 30 days that take it from a hackathon demo to a product a real sponsor can use on mainnet.

## 3. Problem Statement & Objective

**Problem being addressed**

Companies, universities and developer communities want to reward consistency (shipping code, staying active), but they pay by hand and cannot prove the prize existed or reached the right person. Aret's MVP solves the payment side on Stellar, but three gaps block real use today:

- Workouts are self-reported, so movement challenges cannot be paid fairly.
- There are no accounts or database: workouts live in the browser and the "one claim per GitHub account" rule lives in server memory.
- Prizes are testnet XLM only; sponsors need a stable asset (USDC) on mainnet.

**Objective of this Instaward**

At the end of 30 days, a real sponsor can fund a USDC challenge on Stellar mainnet, and users who meet a verified coding or workout goal are paid automatically, with every claim stored and auditable.

## 4. Scope of Work (30-Day Deliverables)

### 4.1 In-Scope Deliverables

| Deliverable | Description (what will be built) | Why this matters |
|---|---|---|
| Deliverable 1: Accounts and persistent data | Sign in with GitHub (OAuth). Postgres database (Supabase) for profiles, workouts, challenges metadata and claims. The verifier reads and writes claims in the database instead of memory. | Users keep their history across devices, and the "one claim per account" rule survives restarts, which makes payouts auditable. |
| Deliverable 2: Verified workouts | Strava OAuth connection. The verifier reads activities (type, duration, date) and can approve movement challenges, not only GitHub ones. New challenge type in the API: commit streak, workout minutes, or both. | Turns the "balance code and movement" promise into something a sponsor can pay for without trusting self-reported data. |
| Deliverable 3: USDC challenges on mainnet | Guided USDC trustline in the web app, challenges created and paid in USDC, contract hardening (extra tests for edge cases, admin key rotation), deployment to Stellar mainnet and one pilot challenge with a real sponsor. | Proves the product works with real money and a real sponsor, which is the step before applying for larger funding. |

**Out of scope (explicitly not included)**

- Garmin, Apple Health or other wearables besides Strava.
- XP, levels, ranks, collections or social feed.
- Decentralized verifier (multisig or oracle); the verifier stays a single signing key.
- Third-party security audit of the contract.
- Native mobile apps.

### 4.2 Deliverable-Aligned Budget Request

| Deliverable | Requested Budget Amount | Rationale for Budget Request |
|---|---|---|
| Deliverable 1 | $1,500 | Development time for OAuth, database schema and API migration; database hosting. |
| Deliverable 2 | $1,500 | Development time for the Strava integration and verification rules. |
| Deliverable 3 | $2,000 | Development time for USDC flow and contract hardening; paid API instance so the verifier never sleeps; mainnet fees. |
| **Total** | **$5,000** | |

## 5. 30-Day Execution Plan & Timeline

### 5.1 Weekly Breakdown

| Week | Planned Work | Expected Output |
|---|---|---|
| Week 1 | GitHub login, database schema, move workouts and claims to the database | Users sign in and their data persists; claims stored in Postgres |
| Week 2 | Strava OAuth, activity reading, movement and mixed challenge types in the verifier | A movement challenge pays out on testnet from a real Strava activity |
| Week 3 | USDC trustline flow, USDC challenges, contract tests for edge cases and admin rotation | USDC challenge created and paid on testnet; test suite extended |
| Week 4 | Mainnet deployment, pilot challenge with a sponsor, docs and demo video | Mainnet contract live, pilot challenge funded and at least one payout |

## 6. Evidence of Completion (Required)

### 6.1 Planned Evidence to Be Submitted

| Deliverable | Evidence Type | Description |
|---|---|---|
| Deliverable 1 | Live demo link, repo, screen recording | Sign in with GitHub on the live site, log a workout, sign in from another browser and see the same data; database migration files in the repo. |
| Deliverable 2 | Demo video, testnet tx hash | Connect Strava, complete a workout, claim a movement challenge; link to the payout transaction on Stellar Expert. |
| Deliverable 3 | Mainnet contract ID, tx hashes, sponsor confirmation | Mainnet contract on Stellar Expert, the sponsor's funding transaction, at least one USDC payout transaction. |

### 6.2 Evidence Verification Checklist (For Ambassador Use)

| Deliverable | Evidence Present | Evidence Partial | Evidence Missing | Comments |
|---|---|---|---|---|
| Deliverable 1 | ☐ | ☐ | ☐ | |
| Deliverable 2 | ☐ | ☐ | ☐ | |
| Deliverable 3 | ☐ | ☐ | ☐ | |

## 7. Next-Step Alignment

### 7.1 Anticipated Next Step After Completion

- ☒ Apply to SCF Build Award
- ☐ Continue development independently
- ☐ Apply for a follow-on Instaward (if eligible)
- ☐ Seek other ecosystem support
- ☐ Other:

## 8. Instawards Constraints Acknowledgement

By submitting this SOW, the Builder acknowledges:

- ☒ This scope will be completed within 30 days or less.
- ☒ Instawards support execution, not open-ended exploration.
- ☒ A project may receive no more than two follow-on Instawards.
- ☒ Each Instaward is capped at $5,000.
- ☒ Total Instawards funding may not exceed $15,000.

## 9. Submission Confirmation

Once finalized, this Statement of Work will be submitted by the Ambassador Chapter Lead via the Instawards Airtable submission form for review and approval.

The hackathon MVP scope (what is already built) is documented in [docs/scope-of-work.md](docs/scope-of-work.md).
