# PETAL veri modeli

PostgreSQL şeması [001_initial.sql](../server/db/migrations/001_initial.sql) ile kurulur. `user_sessions`, Express session store'unun teknik tablosudur. Session payload'ındaki kullanıcı kimliği uygulama tarafından doğrulandığı için bu tabloda ayrı bir user foreign key bulunmaz.

```mermaid
erDiagram
    USERS ||--|| USER_SETTINGS : has
    USERS ||--o{ HABITS : owns
    CATEGORIES ||--o{ HABITS : classifies
    HABITS ||--o{ HABIT_COMPLETIONS : records
    USERS ||--o{ HABIT_COMPLETIONS : owns

    USERS {
        uuid id PK
        varchar email UK
        varchar display_name
        varchar password_hash
        timestamptz created_at
    }
    USER_SETTINGS {
        uuid user_id PK, FK
        varchar theme
        smallint week_starts_on
        varchar time_zone
    }
    CATEGORIES {
        smallint id PK
        varchar name UK
    }
    HABITS {
        uuid id PK
        uuid user_id FK
        smallint category_id FK
        varchar name
        varchar description
        varchar icon
        date created_on
        date archived_on
        varchar legacy_id
    }
    HABIT_COMPLETIONS {
        uuid user_id PK, FK
        uuid habit_id PK, FK
        date completion_date PK
        timestamptz recorded_at
    }
    USER_SESSIONS {
        varchar sid PK
        json sess
        timestamptz expire
    }
    SCHEMA_MIGRATIONS {
        text name PK
        text checksum
        timestamptz run_at
    }
```

Habit sahibi ve habit kimliği, completion tablosundaki aynı foreign key içinde denetlenir. Bir owner farklı bir owner'ın habit ID'sini kullanırsa PostgreSQL kaydı kabul etmez. `(user_id, habit_id, completion_date)` primary key'i aynı gün için en fazla bir completion kaydına izin verir. `archived_on` habit'in takvimde sayılabildiği son gündür. Arşivleme, eski completion satırlarına dokunmaz.
