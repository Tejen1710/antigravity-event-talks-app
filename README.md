# BigQuery Release Notes Dashboard

A premium, modern web dashboard built with a Python Flask backend and a vanilla HTML5, CSS3, and JavaScript frontend. It tracks, parses, and displays release notes from Google Cloud BigQuery, offering advanced filtering, keyword searching, and direct integration with Twitter/X for sharing individual updates.

---

## 🚀 Key Features

*   **Granular Update Splitting**: Splits composite daily release notes into separate cards based on their update type (`Feature`, `Change`, `Deprecation`, etc.).
*   **Performance Cache**: Implements a 1-hour in-memory cache to load updates instantly while minimizing external feed queries. Contains an explicit **Sync Feed** button to force-refresh when needed.
*   **Search & Filter**: Instantly search titles, types, dates, or details via a responsive client-side filter system. Sidebar badges display the total counts for each update type.
*   **X / Twitter Composer Modal**: Custom-designed tweet dialog featuring an editable composer preview, character limits (280 max), a responsive progress bar, and a redirection to X Web Intent.
*   **Premium Visual Design**: Styled with a dark-mode theme, glassmorphism filters, neon cyan highlights, custom icons, and smooth stagger animations.

---

## 🛠️ Technology Stack

*   **Backend**: Python 3.12+, Flask 3.0+, Requests 2.32+
*   **Frontend**: Vanilla HTML5, CSS3, JavaScript (ES6+)

---

## 📂 Project Structure

```text
bq-releases-notes/
│
├── app.py                # Flask server, caching logic, and XML RSS feed parser
├── README.md             # Project documentation and setup guide
├── .gitignore            # Git exclusion rules
│
├── templates/
│   └── index.html        # Main dashboard markup structure
│
└── static/
    ├── css/
    │   └── style.css     # Dark mode dashboard styling rules
    └── js/
        └── main.js       # Search, filter, modal and sharing JS script
```

---

## ⚙️ Setup and Installation

### 1. Prerequisites
Ensure you have Python 3.8+ installed on your machine.

### 2. Install Dependencies
Install the required Python packages using pip:
```bash
pip install flask requests
```

### 3. Run the Server
Launch the Flask development server:
```bash
python app.py
```
By default, the application runs on **`http://127.0.0.1:5000/`**.

---

## 💡 How It Works

1.  **Fetching & Parsing**: The Flask backend grabs the official XML feed. Using standard library XML parsing and regular expressions, it extracts each sub-update and constructs individual cards.
2.  **API Delivery**: The frontend queries the `/api/notes` endpoint to receive a structured JSON payload of updates.
3.  **Rendering**: `main.js` populates the release notes grid, mapping colors dynamically (Green for Features, Blue for Changes, Orange for Deprecations).
4.  **Sharing**: Clicking **Tweet** loads the modal, fetches the pre-composed text, validates length constraints, and hands it off to Twitter's web composition interface.
