erDiagram
    USERS ||--o| AUTH_CREDENTIALS : has
    AUTH_CREDENTIALS ||..o{ AUTH_SESSIONS : starts

    USERS ||..o{ PROJECTS : publishes
    USERS ||..o{ HACKATHONS : organizes
    HACKATHONS o|..o{ PROJECTS : includes

    USERS ||--o{ FOLLOWS : "follower"
    USERS ||--o{ FOLLOWS : "followed user"
    USERS ||--o{ PROJECT_LIKES : gives
    PROJECTS ||--o{ PROJECT_LIKES : receives

    USERS ||..o{ COMMENTS : writes
    PROJECTS ||..o{ COMMENTS : has
    COMMENTS o|..o{ COMMENTS : "parent of"

    USERS ||..o{ MEDIA_ASSETS : uploads
    PROJECTS ||..o{ MEDIA_ASSETS : has

    USERS ||..o{ INTERACTION_EVENTS : performs
    PROJECTS ||..o{ INTERACTION_EVENTS : receives
    USERS ||..o{ REWARD_LEDGER : earns
    INTERACTION_EVENTS ||..o{ REWARD_LEDGER : "source for"