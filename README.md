<div align="center">
  <img width="1200" height="475" alt="PRINTA Banner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />

  <h1>🚀 PRINTA: Modern Printing Management</h1>
  <p><i>A seamless, real-time bridge between customers and printers.</i></p>

  <p>
    <img src="https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" />
    <img src="https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white" />
    <img src="https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white" />
    <img src="https://img.shields.io/badge/Appwrite-FD366E?style=for-the-badge&logo=appwrite&logoColor=white" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white" />
  </p>
</div>

---

## 📖 Introduction

**PRINTA** is a serverless, real-time printing management application designed to eliminate the friction in traditional print-on-demand services. By leveraging a QR-code-driven workflow, PRINTA allows customers to upload files instantly, pay remotely, and verify their identity, all while giving printers a high-performance dashboard to manage their business.

---

## ✨ Key Features

### 🏢 For Printers (Vendors)
- **Live Dashboard**: Real-time job arrival notifications with custom sound alerts.
- **Job Management**: One-click download, print optimization, and status tracking (Pending/Completed).
- **Payment Verification**: Request payments for remote jobs and confirm receipt uploads.
- **PWA Ready**: Install the dashboard as a native mobile or desktop app.
- **Account Security**: Comprehensive suspension and appeal system.

### 👤 For Customers
- **Instant Access**: No login required for customers—just scan a QR code or enter a 6-digit printer code.
- **On-Site & Remote Uploads**: Send files directly from your phone, whether you're at the shop or at home.
- **Identity Verification**: Secure photo-based verification for remote pickups.
- **Real-time Reminders**: Automated pickup notifications based on scheduled times.

### 🛡 Admin Controls
- **System Health**: Real-time latency and database connectivity monitoring.
- **Delegated Access**: Create restricted access codes for support staff.
- **Audit Logs**: Track sensitive admin actions for security.

---

## 🛠 Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, Vite, TypeScript |
| **Styling** | Tailwind CSS (Space Grotesk Typography) |
| **Backend** | Appwrite (Auth, Database, Storage, Functions) |
| **PWA** | Vite PWA Plugin |
| **Notifications** | Web Audio API, Web Notifications API |

---

## 🚀 Getting Started

### Prerequisites
- Node.js (v18+)
- An Appwrite Cloud account (or self-hosted)

### Local Setup

1.  **Clone the repository**
    ```bash
    git clone https://github.com/your-repo/printa-app.git
    cd printa-app
    ```

2.  **Install dependencies**
    ```bash
    npm install
    ```

3.  **Environment Configuration**
    Create a `.env` file in the root directory:
    ```env
    VITE_GEMINI_API_KEY=your_gemini_api_key_here
    ```

4.  **Backend Configuration**
    Update the constants in `src/services/appwrite.ts` with your Appwrite Project ID and Collection IDs.

5.  **Run Development Server**
    ```bash
    npm run dev
    ```

---

## 📂 Project Structure

```text
├── src/
│   ├── components/    # UI Components & Pages
│   ├── services/      # Appwrite & Logic layer
│   ├── hooks/         # Custom React Hooks (Auth/Theme)
│   ├── contexts/      # React Context API
│   ├── types.ts       # TypeScript Definitions
│   └── router.tsx     # Application Routing
├── public/            # Static Assets & PWA Icons
└── vite.config.ts     # Build & PWA Configuration
```

---

## 🏗 Architecture

```mermaid
graph TD
    A[Customer Browser] -->|Upload File| B(Appwrite Storage)
    A -->|Create Job| C(Appwrite Database)
    C -->|Real-time Socket| D[Printer Dashboard]
    D -->|Request Payment| C
    C -->|Real-time Socket| A
    D -->|Download/Print| B
```

---

## 📄 License & Credits

Built with ❤️ for a modern printing experience.

**Developer**: Antigravity / XENO
**Project Home**: [AI Studio](https://ai.studio/apps/drive/1FdanuTPrEAoC0l0JVxg6dyPtDAwLg0gk)
