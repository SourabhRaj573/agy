# BigQuery Release Pulse

A premium, interactive web application built with **Python Flask**, **Vanilla JS**, and **Vanilla CSS** that monitors Google Cloud BigQuery release notes in real time. It parses the Google Cloud RSS feed, structures individual updates, aggregates statistics, and provides an integrated tweet composer with automatic URL counting and truncation helper.

![Aesthetic Dashboard Preview](https://img.shields.io/badge/UI-Glassmorphic%20Dark-indigo)
![Python Version](https://img.shields.io/badge/Python-3.14%2B-blue)
![Framework](https://img.shields.io/badge/Framework-Flask%203.1-emerald)

## ✨ Features

- **Granular Feed Parsing**: Reads the GCP Atom XML feed and splits entry summaries by headers to isolate separate updates for the same day.
- **Category Statistics**: Aggregates and displays totals for Features, Changes, Issues/Bugs, and Deprecations.
- **Search & Filter**: Client-side instant keyword search and category pill filtering.
- **Smart Tweet Composer**: Drafts a pre-populated tweet, counts links as 23 characters (simulating Twitter's `t.co` shortening), and automatically truncates descriptions to stay within the 280-character limit.
- **UI Shimmer Skeletons**: Provides smooth loading states.
- **Clipboard Utility**: Copy full update text with one click, accompanied by a visual toast notice.
- **Local Caching**: Caches feed data for 5 minutes in memory to prevent feed server rate-limiting.

## 🚀 Quick Start

### 1. Prerequisites
Ensure you have Python installed on your system.

### 2. Run the App
Navigate to the root directory and start the Flask server:
```bash
python app.py
```
Open your browser and go to:
**[http://127.0.0.1:5000](http://127.0.0.1:5000)**

## 📂 Project Structure
```text
agy-cli-projects/
├── app.py                # Flask Backend & XML Parser
├── templates/
│   └── index.html        # HTML layout & Modal views
├── static/
│   ├── css/
│   │   └── styles.css    # Premium CSS design system
│   └── js/
│       └── app.js        # Responsive javascript engine
└── .gitignore            # Git exclusion rules
```

## 🛠️ Built With
- **Backend**: Python Flask
- **Frontend**: Vanilla HTML5, Vanilla CSS3 (Custom Variables, Grid, Backdrop-Filter), Vanilla JavaScript (ES6)
