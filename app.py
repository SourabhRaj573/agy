import os
import time
import urllib.request
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

# Cache configuration
CACHE_DURATION = 300  # Cache feed for 5 minutes (300 seconds)
cached_updates = None
last_fetched_time = 0

class ReleaseNotesParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.updates = []
        self.current_type = None
        self.current_html = []
        self.current_text = []
        self.in_h3 = False
        
    def handle_starttag(self, tag, attrs):
        if tag == 'h3':
            self.in_h3 = True
            self.save_current_update()
        else:
            if self.current_type is None:
                self.current_type = "Announcement"
            attr_str = "".join([f' {k}="{v}"' for k, v in attrs])
            self.current_html.append(f"<{tag}{attr_str}>")

    def handle_endtag(self, tag):
        if tag == 'h3':
            self.in_h3 = False
        else:
            if self.current_type is not None:
                self.current_html.append(f"</{tag}>")

    def handle_data(self, data):
        if self.in_h3:
            self.current_type = data.strip()
        else:
            if self.current_type is None:
                self.current_type = "Announcement"
            self.current_html.append(data)
            self.current_text.append(data)
                
    def save_current_update(self):
        html_content = "".join(self.current_html).strip()
        text_content = "".join(self.current_text).strip()
        text_content = " ".join(text_content.split())
        
        if html_content:
            type_name = self.current_type or "Announcement"
            self.updates.append({
                'type': type_name,
                'html': html_content,
                'text': text_content
            })
        self.current_html = []
        self.current_text = []
        self.current_type = None

    def get_updates(self):
        self.save_current_update()
        return self.updates

def fetch_and_parse_feed():
    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    req = urllib.request.Request(
        url, 
        headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AntigravityClient/1.0'}
    )
    with urllib.request.urlopen(req) as response:
        xml_data = response.read()
    
    root = ET.fromstring(xml_data)
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    entries = root.findall('atom:entry', ns)
    
    all_updates = []
    
    for entry in entries:
        # Title of the entry in the feed is the date (e.g. "June 15, 2026")
        date = entry.find('atom:title', ns).text
        updated = entry.find('atom:updated', ns).text
        entry_id = entry.find('atom:id', ns).text
        
        # Link if available
        link_elem = entry.find('atom:link', ns)
        link = link_elem.attrib.get('href') if link_elem is not None else "https://cloud.google.com/bigquery/docs/release-notes"
        
        content_elem = entry.find('atom:content', ns)
        if content_elem is not None and content_elem.text:
            parser = ReleaseNotesParser()
            parser.feed(content_elem.text)
            updates = parser.get_updates()
            
            for index, update in enumerate(updates):
                # Unique ID for each individual update block
                update['id'] = f"{entry_id}#{index}"
                update['date'] = date
                update['updated'] = updated
                update['link'] = link
                all_updates.append(update)
                
    return all_updates

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    global cached_updates, last_fetched_time
    
    # Check if force refresh requested
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    current_time = time.time()
    
    try:
        if force_refresh or not cached_updates or (current_time - last_fetched_time > CACHE_DURATION):
            cached_updates = fetch_and_parse_feed()
            last_fetched_time = current_time
            source = "network"
        else:
            source = "cache"
            
        return jsonify({
            'status': 'success',
            'source': source,
            'last_updated': time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(last_fetched_time)),
            'data': cached_updates
        })
    except Exception as e:
        return jsonify({
            'status': 'error',
            'message': str(e)
        }), 500

if __name__ == '__main__':
    # Run the server on port 5000
    app.run(debug=True, host='127.0.0.1', port=5000)
