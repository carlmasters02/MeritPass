-- MeritPass migration 0008 — AI operation kind for interview follow-up questions (D-20261214-2).
alter type ai_op_kind add value if not exists 'interview_guide';
