# PrinKii Website
Official website for PrinKii - Self-service printing solution.

## Domain
**Custom Domain:** prinkii.com  
**GitHub Pages:** Configured for custom domain deployment

## Setup Instructions

### GitHub Pages Configuration
1. Go to your repository settings on GitHub: `https://github.com/YOUR_USERNAME/prinkii-website/settings/pages`
2. Under **"Source"**, select:
   - **Branch:** `main`
   - **Folder:** `/` (root)
3. Click **Save**
4. Under **"Custom domain"**, enter: `prinkii.com`
   - GitHub will automatically create/update the CNAME file
5. Wait for DNS verification (may take a few minutes)

### DNS Configuration
Configure the following DNS records with your domain registrar for `prinkii.com`:

#### Option 1: A Records (Recommended)
```
Type: A
Name: @
Value: 185.199.108.153
TTL: 3600

Type: A
Name: @
Value: 185.199.109.153
TTL: 3600

Type: A
Name: @
Value: 185.199.110.153
TTL: 3600

Type: A
Name: @
Value: 185.199.111.153
TTL: 3600
```

#### Option 2: CNAME Record
```
Type: CNAME
Name: @
Value: YOUR_USERNAME.github.io
TTL: 3600
```
**Note:** Some registrars don't support CNAME for root domains. Use A records in that case.

### SSL Certificate
GitHub Pages automatically provisions SSL certificates for custom domains. After DNS propagation (usually 24-48 hours), GitHub will enable HTTPS automatically.

### Verification
After setup:
1. Visit `https://prinkii.com` (may take up to 24 hours for DNS propagation)
2. Check that the site loads correctly
3. Verify HTTPS is enabled (green padlock in browser)

## Local Development
Use a local server. The 3D kiosk and demo do not load when a file is opened directly:

```bash
# Using Python
python3 -m http.server 8000

# Using Node.js (if you have http-server installed)
npx http-server
```

Then visit `http://localhost:8000`

## Repository Structure
```
prinkii-website/
├── index.html, about.html, download.html, demo.html, 404.html
├── privacy-policy.html, terms-of-use.html
├── assets/
│   ├── site.css        # All styling
│   ├── site.js         # Navigation, scroll effects, contact form
│   ├── kiosk3d.js      # 3D kiosk model and drag-to-rotate viewer
│   ├── mini3d.js       # 3D mini PrinKii shown in the home page hero
│   ├── screens.js      # Phone and kiosk screen drawings
│   ├── steps.js        # Animated screens in "How it works"
│   ├── demo-app.js     # "Try Kiosk" demo: steps, choices and phone screen
│   └── demo.js         # "Try Kiosk" demo: 3D person, camera and buttons
├── images/
├── robots.txt, sitemap.xml, site.webmanifest
└── CNAME               # Custom domain configuration
```

## Notes
- After changing anything in `assets/`, run `python tools/stamp-assets.py` before committing. It makes sure visitors get the new files straight away
- When you add a page, add it to `sitemap.xml` and give it its own title, description and canonical link
- The FAQ appears twice in `index.html`: on the page and in the JSON-LD block in `<head>`. Keep them the same
- The CNAME file must be in the root directory for custom domain to work
- GitHub Pages serves static files only (HTML, CSS, JavaScript, images)
- Changes pushed to the main branch will automatically deploy to the live site
