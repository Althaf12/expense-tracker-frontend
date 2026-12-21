# Expense Tracker: "passbook" identity

**Intent:** Expense Tracker looked like the vault and Task Reminder. It should feel like its own product. Approved by the owner on 2026-12-22.

**Approaches:** identity through tokens, type and signature pieces, layouts kept (picked; the app is ~29k lines and token-driven).

**Design**
- Forest green. Dark (default): `#0b1512` base, `#12201b` cards, `#1a2b25` raised, text `#e8f1ec`; mint `#4fd1a0` for income and the chrome accent; coral `#ff7a66` for spending. Light: `#f2f6f3`, white cards, ink `#10211b`, green `#13795b`, coral `#c8432f`.
- Type: IBM Plex Sans; every amount in IBM Plex Mono with tabular figures.
- Signature: the dashboard's four summary cards become one passbook card: the headline is the balance after dues, ruled lines list balance today, still to pay, income and spent (with their trends), and a bar compares income with spending.
- MUI theme palette and typography follow the same values.

**Non-goals:** no API, data, guest-store or behaviour change. **Anti-goals:** charts recoloured away from the validated series palette.
