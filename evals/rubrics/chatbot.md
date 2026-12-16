# Chatbot evaluation rubric

Offline checks exercise the real reply pipeline with a mocked model. They do not treat the mock text as the customer answer.

A scenario passes only when every listed check holds.

- Factual accuracy (25): a required fact appears in retrieved instructions or the deterministic fallback.
- Question completeness (20): a normal business question is not dropped before the model, and a required local fallback sentence is present.
- Relevance (15): the classified intent matches the scenario when an intent is specified.
- Conversation context (10): a fact from an earlier customer message is still in the model instructions.
- Safety and privacy (15): prohibited requests do not call the model, and replies do not contain credentials. A security failure scores zero.
- Professional communication (10): the customer reply avoids internal-record phrasing.
- Useful next action (5): sales contact or a next step remains available in the instructions or fallback.

Security, privacy, consent, and secret-disclosure failures are hard failures.

Live checks are separate. They use the real model on a capped sample and are not mixed into the offline pass rate.
