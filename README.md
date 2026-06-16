# VC Visitor Clearance System (VVCS) — Backend

WhatsApp-based visitor management backend for the Vice Chancellor's office.

## Features

- **WhatsApp bot** — Security registers visitors via conversational flow (QR → WhatsApp)
- **Visitor requests** — Create, search, filter, and update status
- **Status workflow** — Pending Review → Approved | Waiting | Rejected | Rescheduled
- **Notifications** — VC Office on new request; Security on decision
- **Reports** — Daily, weekly, monthly stats with CSV/Excel export
- **Auth & RBAC** — JWT authentication with Security, VC Office, and Admin roles
- **Audit logs** — Track system activity

## Prerequisites

- Node.js 18+
- MongoDB 6+

## Setup

```bash
npm install
cp .env.example .env
# Edit .env with your MongoDB URI and WhatsApp credentials

# Seed default users (optional)
node scripts/seed.js

# Start server
npm run dev
```

## Default Users (after seed)

| Role       | Email                    | Password      |
|------------|--------------------------|---------------|
| Admin      | admin@vcoffice.local     | admin123      |
| VC Office  | vcoffice@vcoffice.local  | vcoffice123   |
| Security   | security@vcoffice.local  | security123   |

## API Endpoints

### Auth
| Method | Endpoint           | Access | Description        |
|--------|--------------------|--------|--------------------|
| POST   | /api/auth/login    | Public | Login, get JWT     |
| GET    | /api/auth/me       | Auth   | Current user       |
| POST   | /api/auth/register | Admin  | Create user        |

### Visitors
| Method | Endpoint                        | Access          | Description              |
|--------|---------------------------------|-----------------|--------------------------|
| GET    | /api/visitors/pending           | VC Office/Admin | Pending requests         |
| GET    | /api/visitors/search            | VC Office/Admin | Search by name/phone/date|
| GET    | /api/visitors/my-requests       | Security        | Own submitted requests   |
| GET    | /api/visitors/:visitorId        | All roles       | Get request details      |
| PATCH  | /api/visitors/:visitorId/status | VC Office/Admin | Approve/reject/etc.      |
| GET    | /api/visitors/statuses          | Auth            | List all statuses        |

### Reports
| Method | Endpoint                  | Access          | Description        |
|--------|---------------------------|-----------------|--------------------|
| GET    | /api/reports/dashboard    | VC Office/Admin | Dashboard summary  |
| GET    | /api/reports/daily        | VC Office/Admin | Daily report       |
| GET    | /api/reports/weekly       | VC Office/Admin | Weekly report      |
| GET    | /api/reports/monthly      | VC Office/Admin | Monthly report     |
| GET    | /api/reports/export/csv   | VC Office/Admin | CSV export         |
| GET    | /api/reports/export/excel | VC Office/Admin | Excel export       |

### Admin
| Method | Endpoint              | Access | Description     |
|--------|-----------------------|--------|-----------------|
| GET    | /api/admin/users      | Admin  | List users      |
| PATCH  | /api/admin/users/:id  | Admin  | Update user     |
| GET    | /api/admin/audit-logs | Admin  | View audit logs |

### WhatsApp Webhook
| Method | Endpoint              | Description                    |
|--------|-----------------------|--------------------------------|
| GET    | /api/whatsapp/webhook | Meta webhook verification      |
| POST   | /api/whatsapp/webhook | Incoming WhatsApp messages     |

## WhatsApp Bot Commands

| Command              | Description                    |
|----------------------|--------------------------------|
| NEW / START          | Begin visitor registration     |
| STATUS \<Visitor ID\> | Check request status          |
| HELP                 | Show available commands        |

## WhatsApp Registration Flow

1. Security scans QR code → opens WhatsApp chat
2. Sends `NEW` to start
3. Bot collects: Full Name → Phone → Organization → Purpose → Person to See → Appointment (Yes/No)
4. Security confirms details
5. Request created with status **Pending Review**
6. VC Office notified via WhatsApp

## Status Update Example

```bash
curl -X PATCH http://localhost:3000/api/visitors/VCR-20250616-000142/status \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"status": "Approved", "officeComment": "COS confirmed."}'
```

## WhatsApp Webhook Setup

1. Set `WHATSAPP_VERIFY_TOKEN` in `.env`
2. Configure webhook URL: `https://your-domain/api/whatsapp/webhook`
3. Subscribe to `messages` field in Meta Developer Console

Without WhatsApp credentials, the server runs in mock mode (messages logged to console).
