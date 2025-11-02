# Pocta Web Client — Developer Guide

## 🧱 Requirements

- Docker and Docker Compose installed
- Visual Studio Code (recommended)  
  Extensions:
  - **ESLint** (`dbaeumer.vscode-eslint`)
  - **Prettier - Code Formatter** (`esbenp.prettier-vscode`)
  - _(optional)_ **Run On Save** (`emeraldwalk.runonsave`) for auto-fix on save

---

## 🚀 Start development server

```bash
docker compose up
```
   
Open your browser at http://localhost:3000

## 🧹 Lint and format code (Run inside Docker):

Inside running container:
```bash
docker compose exec web-client npm run lint -- --fix
```
Uses:

eslint.config.mjs → ESLint (Next.js + TypeScript + Prettier)
.prettierrc → formatting rules


## VS Code: autosave, lint, and format
Create .vscode/settings.json:
{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "editor.codeActionsOnSave": {
    "source.fixAll": "always",
    "source.fixAll.eslint": "always"
  },

  "eslint.useFlatConfig": true,
  "eslint.validate": [
    "javascript",
    "javascriptreact",
    "typescript",
    "typescriptreact"
  ],

  "runOnSave.commands": [
    {
      "match": ".*\\.(ts|tsx|js|jsx)$",
      "cmd": "docker compose exec web-client npm run lint -- --fix",
      "runningStatusMessage": "Docker ESLint running...",
      "finishStatusMessage": "Docker ESLint done."
    }
  ]
}

Install VS Code extensions:

ESLint (dbaeumer.vscode-eslint)
Prettier (esbenp.prettier-vscode)
Run On Save (emeraldwalk.runonsave)

Notes:
Open VS Code in folder containing .vscode/.
docker compose up must be running, since exec runs inside the container.


Other IDEs (TODO)

## Folder structure
   .
   ├─ src/ # source code
   │ ├─ app/... # Next.js routes/pages
   │ ├─ components/... # reusable components
   │ ├─ types/... # type definitions
   │ ├─api/... # api function definitions
   │ └─context/... # context structures
   ├─ docker-compose.yml # services (web-client)
   ├─ Dockerfile # image for web-client
   ├─ package.json # scripts and deps
   ├─ eslint.config.mjs # ESLint rules
   ├─ .prettierrc # Prettier rules
   └─ .vscode/ # local editor settings (optional)
