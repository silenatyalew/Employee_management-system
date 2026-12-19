# Employee Management System

A full-stack Employee Management SaaS built with React, Node.js, Express, and MongoDB.

## Features

- Company registration and login with JWT authentication
- Role-based access control (Admin, Manager, Employee, Intern)
- Project management with team assignment and progress tracking
- Task management with Kanban board, priorities and deadlines
- Employee management with activate/deactivate
- Real-time dashboard with charts and statistics
- Notifications system
- Settings — profile, password, company info, preferences
- Dark / Light theme
- Responsive design (mobile + desktop)

## Tech Stack

**Frontend:** React, Vite, Tailwind CSS, React Router DOM, Lucide React, Framer Motion

**Backend:** Node.js, Express.js, MongoDB, Mongoose, JWT, bcryptjs

## Getting Started

### 1. Backend

```bash
cd backend
npm install
# Create a .env file with:
# PORT=5000
# MONGO_URI=mongodb://127.0.0.1:27017/employee_saas
# JWT_SECRET=your_secret_key
# CLIENT_URL=http://localhost:5173
npm run dev
```

### 2. Frontend

```bash
cd saas-project
npm install
npm run dev
```

### 3. Open in browser

```
http://localhost:5173
```

## Project Structure

```
Employee Management System/
├── backend/          # Node.js + Express API
│   ├── controllers/
│   ├── models/
│   ├── routes/
│   ├── middleware/
│   └── server.js
└── saas-project/     # React frontend
    └── src/
        ├── pages/
        ├── components/
        ├── layouts/
        ├── services/
        └── context/
```

## Developer

Built by **Ethio Coder**
