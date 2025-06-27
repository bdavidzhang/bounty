# CodeBounty - Simple Coding Bounty Platform

A minimalistic HTML-based platform where people can post coding-related bounties and developers can find and apply for them.

## Features

- **Clean, responsive design** that works on all devices
- **Post bounties** with budget, difficulty, and technology requirements
- **Browse bounties** with interactive cards
- **Modal forms** for easy bounty creation
- **Live statistics** showing platform metrics
- **No backend required** - everything runs in the browser

## Getting Started

Simply open `index.html` in your web browser. That's it!

```bash
# Option 1: Open directly in browser
open index.html

# Option 2: Serve with a simple HTTP server
python -m http.server 8000
# Then visit http://localhost:8000

# Option 3: Use Node.js http-server
npx http-server
```

## Project Structure

```
bounties/
├── index.html          # Main application file
├── README.md           # This file
└── .github/
    └── copilot-instructions.md
```

## How It Works

- All bounty data is stored in JavaScript arrays (no database needed)
- New bounties are dynamically added to the top of the list
- Clicking on bounty cards shows detailed information
- Form validation ensures all required fields are completed
- Fully responsive design adapts to different screen sizes

## Technologies Used

- **HTML5** - Structure and content
- **CSS3** - Styling with modern features like Grid and Flexbox
- **Vanilla JavaScript** - Interactive functionality
- **No frameworks** - Pure web technologies only

## Customization

You can easily customize the platform by:

- Modifying the `bounties` array to add more sample data
- Updating the CSS styles to match your brand
- Adding new form fields or bounty properties
- Extending the JavaScript functionality

## Deployment

Deploy anywhere that serves static files:
- GitHub Pages
- Netlify
- Vercel
- Any web server

No build process required!
