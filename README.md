# Organization Management Service

A multi-tenant backend service built with Node.js and MongoDB that supports creating and managing organizations with dynamic collection creation.

## Features

- **Multi-tenant Architecture**: Each organization gets its own MongoDB collection
- **Master Database**: Centralized metadata storage for all organizations
- **Dynamic Collection Creation**: Collections are created automatically with pattern `org_<organization_name>`
- **Authentication**: JWT-based authentication for secure operations
- **RESTful API**: Clean REST API endpoints for organization management

## Technology Stack

- **Node.js**: Runtime environment
- **Express.js**: Web framework
- **MongoDB**: Database with Mongoose ODM
- **JWT**: JSON Web Tokens for authentication
- **bcryptjs**: Password hashing

## Prerequisites

- Node.js (v14 or higher)
- MongoDB (v4.4 or higher) - running locally or MongoDB Atlas connection string
- npm or yarn

## Installation

1. Clone the repository or navigate to the project directory

2. Install dependencies:
```bash
npm install
```

3. Create a `.env` file in the root directory:
```env
PORT=3000
MONGODB_URI=your-mongodb-url
JWT_SECRET=your-jwt-secretkey
```

4. Start MongoDB (if running locally):
```bash
# Make sure MongoDB is running on your system
# For Windows: MongoDB should be running as a service
# For Linux/Mac: mongod
```

## Run Instructions

1. **Bootstrap the database**
   - Ensure MongoDB is running locally or that the connection string in `.env` points to a reachable cluster.

2. **Start the API server**
   ```bash
   # Development mode with live reload
   npm run dev

   # Production mode
   npm start
   ```

3. **Verify the service**
   - `GET http://localhost:3000/health` should return a 200 response.
   - Use the `POST /org/create` route to register your first tenant.

The server defaults to `http://localhost:3000`, but honors the `PORT` value set in `.env`.

## Architecture Overview

```
┌──────────────────────────────────────────────┐
│                  Client Apps                 │
└───────────────┬──────────────────────────────┘
                │ REST/JSON over HTTPS
┌───────────────▼───────────────┐
│           Express API         │
├───────────────┬───────────────┤
│ Auth Routes   │ Organization  │
│ (`authRoutes`)│ Routes        │
└───────┬───────┴───────┬───────┘
        │               │
┌───────▼──────┐ ┌──────▼──────────────────────┐
│ Middleware   │ │ Controllers / Services      │
│ (`auth.js`)  │ │ (`authController`, `organizationController`)│
└───────┬──────┘ └────────┬────────────────────┘
        │                  │
┌───────▼──────────────────▼────────────────────┐
│                Data Layer                     │
│ - MongoDB master metadata (`Organization`)    │
│ - Dynamic org collections (`org_<name>`)      │
│ - User model (`User`)                         │
└───────────────────────────────────────────────┘
```

## Design Notes

- **Multi-tenancy through collection per org**: Keeps data isolated without needing multiple databases, simplifying deployment.
- **Master metadata registry**: `Organization` model stores connection info, enabling lookup and validation before touching tenant data.
- **JWT-authenticated admin actions**: Ensures destructive operations (`DELETE /org/delete`) are authorized.
- **Controller/Middleware split**: Controllers handle orchestration while middleware (`auth.js`) ensures tokens are decoded consistently.

## API Routes

- `GET /health`: Quick status check to confirm the service is running.
- `POST /org/create`: Registers a new organization, creates its collection, and seeds the first admin.
- `GET /org/get`: Returns stored metadata for a specific organization name.
- `PUT /org/update`: Updates admin credentials or renames an organization (renames collection and migrates data automatically).
- `DELETE /org/delete`: Removes an organization and its collection; requires a valid admin JWT.
- `POST /admin/login`: Authenticates an admin and issues a JWT containing user and organization identifiers.

**Note:** JWT tokens embed:
- `userId`: Admin user ID
- `organizationId`: Organization ID
- `organizationName`: Organization name



## Security Considerations

1. **JWT Secret**: Change the default JWT_SECRET in production
2. **Password Hashing**: Passwords are automatically hashed using bcrypt
3. **Input Validation**: Organization names are normalized and sanitized
4. **Authentication**: Delete operations require valid JWT tokens
5. **Authorization**: Users can only delete their own organization

## Future Enhancements

- Add authentication to GET and PUT endpoints if needed
- Implement organization name change with data migration
- Add pagination for listing organizations
- Add user management endpoints
- Implement rate limiting
- Add request validation middleware
- Add comprehensive logging
- Add unit and integration tests

## Made by Sunay Revad 