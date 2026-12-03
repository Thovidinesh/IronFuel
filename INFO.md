
React - Component architecture and state management
Node.js - REST APIs and authentication
Python - AI services and data processing
FastAPI - Microservice architecture
PostgreSQL - Database design
Prisma - ORM and migrations
AI/LLM - Prompt engineering and AI integration
Docker - Containerization and deployment
Git - Version control and collaboration

Express – REST API development.
Prisma – Database ORM.
PostgreSQL driver – Database connection.
JWT – Authentication.
bcryptjs – Password hashing.
Helmet – Security headers.
express-rate-limit – API rate limiting.
Nodemon – Automatic server restarts during development.

#Process for the development 
->React requests a workout plan.
->Node.js verifies the user's authentication.
->Node.js retrieves the user's profile and relevant workout history.
->Node.js sends the required information to FastAPI.
->FastAPI constructs the prompt.
->OpenRouter generates the plan.
->FastAPI validates the response.
->Node.js stores the approved plan in PostgreSQL.
->React displays the plan.