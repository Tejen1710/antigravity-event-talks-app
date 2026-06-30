import re
import html
import logging
from datetime import datetime
import requests
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, request

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__)

# Constants
FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
NAMESPACE = {'atom': 'http://www.w3.org/2005/Atom'}

# Simple in-memory cache
cache = {
    "data": None,
    "last_fetched": None
}

def clean_html_for_tweet(html_content):
    """Strips HTML tags, normalizes whitespace, and decodes HTML entities."""
    # Remove HTML tags
    text = re.sub(r'<[^>]+>', '', html_content)
    # Normalize whitespaces
    text = re.sub(r'\s+', ' ', text).strip()
    # Decode HTML entities
    return html.unescape(text)

def generate_tweet_text(date, update_type, body_html, link):
    """Generates a nicely formatted, character-count compliant tweet text."""
    clean_text = clean_html_for_tweet(body_html)
    
    # Customize emoji and hashtags
    emoji = "📢"
    if update_type.lower() == "feature":
        emoji = "🚀"
    elif update_type.lower() == "deprecation":
        emoji = "⚠️"
    elif update_type.lower() == "change":
        emoji = "🔄"
        
    prefix = f"{emoji} BigQuery [{update_type}] ({date}): "
    hashtags = "#BigQuery #GoogleCloud #DataEngineering"
    link_part = f" {link}"
    
    max_tweet_len = 280
    # Available space for body text
    avail_len = max_tweet_len - len(prefix) - len(link_part) - len(hashtags) - 2 # extra spaces
    
    if len(clean_text) > avail_len:
        body = clean_text[:avail_len - 3] + "..."
    else:
        body = clean_text
        
    return f"{prefix}{body}{link_part} {hashtags}"

def fetch_and_parse_feed():
    """Fetches the XML feed and parses it into structured updates."""
    try:
        response = requests.get(FEED_URL, timeout=15)
        response.raise_for_status()
    except Exception as e:
        logger.error(f"Error fetching feed: {e}")
        # If we have cached data, return that instead of crashing
        if cache["data"]:
            logger.info("Serving stale cached data due to fetch failure.")
            return cache["data"], cache["last_fetched"], True
        raise e

    try:
        root = ET.fromstring(response.content)
        entries = root.findall('atom:entry', NAMESPACE)
        
        parsed_updates = []
        for entry in entries:
            date = entry.find('atom:title', NAMESPACE).text
            link_elem = entry.find('atom:link', NAMESPACE)
            link = link_elem.get('href') if link_elem is not None else ""
            content_elem = entry.find('atom:content', NAMESPACE)
            content_html = content_elem.text if content_elem is not None else ""
            
            # Google Cloud feed entries group multiple updates inside <h3> tags
            pattern = re.compile(r'<h3>(.*?)</h3>(.*?)(?=<h3>|$)', re.DOTALL)
            matches = pattern.findall(content_html)
            
            if matches:
                for idx, (utype, ubody) in enumerate(matches):
                    utype = utype.strip()
                    ubody = ubody.strip()
                    uid = f"{link}_{idx}"
                    
                    parsed_updates.append({
                        "id": uid,
                        "date": date,
                        "type": utype,
                        "content_html": f"<h3>{utype}</h3>{ubody}",
                        "content_text": clean_html_for_tweet(ubody),
                        "link": link,
                        "tweet_text": generate_tweet_text(date, utype, ubody, link)
                    })
            else:
                # Fallback if there are no <h3> sub-sections
                parsed_updates.append({
                    "id": link,
                    "date": date,
                    "type": "Update",
                    "content_html": content_html,
                    "content_text": clean_html_for_tweet(content_html),
                    "link": link,
                    "tweet_text": generate_tweet_text(date, "Update", content_html, link)
                })
                
        # Update cache
        cache["data"] = parsed_updates
        cache["last_fetched"] = datetime.now()
        return parsed_updates, cache["last_fetched"], False
        
    except Exception as e:
        logger.error(f"Error parsing feed: {e}")
        if cache["data"]:
            return cache["data"], cache["last_fetched"], True
        raise e

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/notes')
def get_notes():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    
    # Return cached data if available and not forcing refresh
    if cache["data"] and not force_refresh:
        # Check cache age (e.g. 1 hour)
        age = (datetime.now() - cache["last_fetched"]).total_seconds()
        if age < 3600:
            return jsonify({
                "status": "success",
                "cached": True,
                "last_updated": cache["last_fetched"].isoformat(),
                "updates": cache["data"]
            })
            
    try:
        updates, last_updated, is_stale = fetch_and_parse_feed()
        return jsonify({
            "status": "success",
            "cached": is_stale,
            "last_updated": last_updated.isoformat(),
            "updates": updates
        })
    except Exception as e:
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500

if __name__ == '__main__':
    app.run(debug=True, host='127.0.0.1', port=5000)
