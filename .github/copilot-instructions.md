<!-- Use this file to provide workspace-specific custom instructions to Copilot. For more details, visit https://code.visualstudio.com/docs/copilot/copilot-customization#_use-a-githubcopilotinstructionsmd-file -->

# S3-Like File Sharing Application Development Guide

This is a Docker-based S3-like file sharing application with user authentication, file management, and a modern React web interface.

## Project Overview

- **Backend**: Node.js/Express API with PostgreSQL and MinIO storage
- **Frontend**: React web application with authentication
- **Storage**: MinIO S3-compatible object storage
- **Database**: PostgreSQL for users and metadata
- **Orchestration**: Docker Compose for all services

## Key Technologies

- Docker & Docker Compose
- Node.js 18 with Express.js
- React 18
- PostgreSQL 15
- MinIO (S3-compatible)
- JWT Authentication
- Nginx Reverse Proxy

## Development Workflow

1. Modify backend code in `backend/src/`
2. Modify frontend code in `frontend/src/`
3. Run `docker-compose up -d` to start services
4. Access frontend at `http://localhost:3000`
5. API documentation in `backend/README.md`

## Important Files

- `docker-compose.yml` - Service orchestration
- `backend/src/index.js` - Express server entry point
- `backend/src/routes/` - API route definitions
- `backend/src/controllers/` - Business logic
- `frontend/src/pages/Dashboard.js` - Main dashboard component
- `nginx/nginx.conf` - Reverse proxy configuration

## Common Development Tasks

- **Update backend dependencies**: Edit `backend/package.json` then rebuild
- **Update frontend dependencies**: Edit `frontend/package.json` then rebuild
- **Modify database schema**: Edit `backend/scripts/init.sql` and restart postgres
- **Change environment variables**: Update `.env` file and restart services

## Debugging

```bash
# View backend logs
docker-compose logs -f backend

# View frontend logs
docker-compose logs -f frontend

# View database logs
docker-compose logs -f postgres

# Execute command in container
docker-compose exec backend npm install
docker-compose exec frontend npm install
```

## Production Checklist

- [ ] Change JWT_SECRET in .env
- [ ] Update database credentials
- [ ] Update MinIO credentials
- [ ] Configure SSL/HTTPS in nginx
- [ ] Enable production mode in NODE_ENV
- [ ] Set up database backups
- [ ] Configure log rotation
- [ ] Test file upload/download
- [ ] Load test the application
