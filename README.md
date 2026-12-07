# Eventify

Eventify is a full-stack university club and event management platform. It supports student event discovery and registration, club administration, role-based access, PDF certificates, personalized recommendations, and an in-app chatbot.
🚀 Live Demo: [https://eventify-y5o2.onrender.com/] 

### Admin Account - 1

- **Email**: `stayhomegg+admin1@gmail.com`
- **Password**: `gg1234EZ`
- **Role**: Admin (Full permissions)

### Admin Account - 2

- **Email**: `stayhomegg+admin2@gmail.com`
- **Password**: `gg1234EZ`
- **Role**: Admin (Full permissions)

### Student Account

- **Email**: `stayhomegg+student1@gmail.com`
- **Password**: `gg1234EZ`
- **Role**: Student (Event browsing and registration)

## Features

- Student and club-admin accounts with JWT authentication
- Email verification and password reset
- Club creation, joining, and admin management
- Event creation, editing, search, categories, and registration limits
- Event registration, attendance tracking, and cancellation
- Personalized and trending event recommendations
- PDF certificate generation and public certificate verification
- Rule-based chatbot for common platform questions
- Responsive React interface with loading states and toast notifications
- Cloudinary image uploads and MongoDB persistence

## Database Schema

The main collections are `User`, `Role`, `Club`, `Event`, `Registration`, and `Certificate`.

<p align="center">
  <img src="./database.png" alt="Eventify MongoDB ERD" width="750">
</p>

## Technology

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 7, React Router 7, Tailwind CSS, daisyUI |
| Backend | Node.js, Express 5 |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcrypt, HTTP-only cookies |
| Integrations | Cloudinary, Brevo transactional email API, PDFKit |

## Project Structure

```text
Eventify/
├── backend/src/
│   ├── controller/   # HTTP request handlers
│   ├── database/     # MongoDB connection
│   ├── middleware/   # Authentication and uploads
│   ├── model/        # Mongoose schemas
│   ├── route/        # Express route definitions
│   ├── services/     # Business and integration services
│   └── app.js        # Express application
├── frontend/src/
│   ├── components/   # Shared UI components
│   ├── context/      # Global React state
│   ├── pages/        # Route pages
│   └── utils/        # API and utility functions
├── database.svg      # MongoDB ERD source
└── database.png      # MongoDB ERD image
```

## Local Setup

### Prerequisites

- Node.js 22 or later
- MongoDB local instance or MongoDB Atlas
- A Cloudinary account
- A Brevo account for verification and password-reset emails

### 1. Install dependencies

```bash
npm install --prefix backend
npm install --prefix frontend
```

### 2. Configure the backend

Create `backend/.env`:

```env
PORT=3000
NODE_ENV=development
MONGO_URI=mongodb://localhost:27017/eventify
JWT_SECRET=replace-with-a-long-random-secret
JWT_EXPIRES_IN=1d

FRONTEND_URL=http://localhost:5173
CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
BREVO_API_KEY=your-brevo-api-key
EMAIL_FROM=your-verified-sender-email
```

Create a Cloudinary account at [cloudinary.com](https://cloudinary.com/), then find the cloud name, API key, and API secret in the Cloudinary Console's **Dashboard**. Put those values in `backend/.env`.
Create a Brevo account, verify a sender address, and create an API key for transactional email. Put the key and verified sender address in `backend/.env`.

### 3. Start both applications

```bash
# Terminal 1
npm run dev --prefix backend

# Terminal 2
npm run dev --prefix frontend
```

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:3000`

## Available Commands

| Location | Command | Purpose |
| --- | --- | --- |
| Backend | `npm run dev` | Start with nodemon |
| Backend | `npm start` | Start the server |
| Backend | `npm run test-certificate` | Run the certificate generation script |
| Frontend | `npm run dev` | Start the Vite development server |
| Frontend | `npm run build` | Create a production build |
| Frontend | `npm run lint` | Run ESLint |
| Frontend | `npm run preview` | Preview the production build |

The backend also defines `npm test`, but it is currently a placeholder and does not run a test suite.

## Main API Areas

All endpoints below use the `/api` prefix.

| Area | Example endpoints |
| --- | --- |
| Account | `POST /register`, `POST /login`, `GET /logout`, `POST /forgot-password` |
| Profile | `GET /getUserProfile`, `PUT /updateUserProfile` |
| Clubs | `POST /club/create`, `GET /club/getAll`, `POST /club/join/:clubId` |
| Events | `GET /event/future`, `POST /event/create/:clubId`, `PUT /event/update/:eventId` |
| Registrations | `POST /event/register/:eventId`, `DELETE /event/unregister/:eventId` |
| Recommendations | `GET /recommendations/personalized`, `GET /recommendations/trending` |
| Chatbot | `POST /chat/send`, `GET /chat/suggestions`, `GET /chat/history` |
| Certificates | `POST /certificates/generate/:registrationId`, `GET /certificates/user/all` |

Authentication-protected routes require the JWT cookie set during login. Role-protected club and event routes require a `ClubAdmin` account.

## Key Pages

- `/` — landing page
- `/events` — event discovery
- `/event/:id` — event details
- `/my-events` — user registrations
- `/club-dashboard` — club overview
- `/club-management` — club administration
- `/create-event` — event creation
- `/certificates` — certificate downloads
- `/chatbot` — full-page chatbot
- `/profile` — account settings

## Docker

The included Dockerfile builds the Vite frontend and serves it with Express in production.

```bash
docker build -t eventify .
docker run --env-file backend/.env -p 3000:3000 eventify
```

When deployed, set `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET`, email credentials, and any required frontend URL values in the hosting provider's environment.

## Additional Documentation

- [Certificate system](./CERTIFICATE_SYSTEM_README.md)
- [Chatbot](./CHATBOT_README.md)
- [Cloudinary integration](./CLOUDINARY_INTEGRATION.md)
- [Recommendation system](./RECOMMENDATION_SYSTEM_README.md)
- [Forgot-password flow](./FORGOT_PASSWORD_README.md)
- [Detailed ML breakdown](./DETAILED_ML_BREAKDOWN.md)

## License

This project is maintained for educational use. No license has been specified.
