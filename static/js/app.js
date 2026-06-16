// State variables
let releaseUpdates = [];
let filteredUpdates = [];
let currentCategory = 'all';
let searchQuery = '';
let isFetching = false;
let selectedUpdate = null;

// DOM Elements
const refreshBtn = document.getElementById('refresh-btn');
const refreshSpinner = document.getElementById('refresh-spinner');
const syncText = document.getElementById('sync-text');
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search-btn');
const categoryPills = document.getElementById('category-pills');
const releasesContainer = document.getElementById('releases-container');

// Stats Elements
const statTotal = document.getElementById('stat-total');
const statFeatures = document.getElementById('stat-features');
const statChanges = document.getElementById('stat-changes');
const statIssues = document.getElementById('stat-issues');
const statDeprecations = document.getElementById('stat-deprecations');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const tweetTextarea = document.getElementById('tweet-textarea');
const charLimitBadge = document.getElementById('char-limit-badge');
const charCounter = document.getElementById('char-counter');
const closeModalBtn = document.getElementById('close-modal');
const cancelTweetBtn = document.getElementById('cancel-tweet-btn');
const publishTweetBtn = document.getElementById('publish-tweet-btn');
const toastNotification = document.getElementById('toast-notification');

// Page Load initialization
document.addEventListener('DOMContentLoaded', () => {
    // Fetch initial feed data
    fetchFeedData(false);

    // Event listeners
    refreshBtn.addEventListener('click', () => fetchFeedData(true));
    
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.trim().toLowerCase();
        clearSearchBtn.style.display = searchQuery ? 'flex' : 'none';
        applyFilters();
    });

    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        clearSearchBtn.style.display = 'none';
        applyFilters();
        searchInput.focus();
    });

    // Category pills click handler
    categoryPills.addEventListener('click', (e) => {
        const pill = e.target.closest('.pill');
        if (!pill) return;

        // Reset active state
        document.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');

        currentCategory = pill.dataset.category;
        applyFilters();
    });

    // Modal close listeners
    closeModalBtn.addEventListener('click', closeTweetModal);
    cancelTweetBtn.addEventListener('click', closeTweetModal);
    
    // Close modal on clicking overlay
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) {
            closeTweetModal();
        }
    });

    // Tweet Character Counter and limitations
    tweetTextarea.addEventListener('input', updateCharCounter);

    // Publish tweet
    publishTweetBtn.addEventListener('click', sendTweet);
});

// Fetch release notes feed
async function fetchFeedData(forceRefresh = false) {
    if (isFetching) return;
    
    isFetching = true;
    toggleLoadingState(true);

    try {
        const url = `/api/releases${forceRefresh ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`Failed to fetch: ${response.statusText}`);
        }
        
        const result = await response.json();
        
        if (result.status === 'success') {
            releaseUpdates = result.data;
            updateStats();
            applyFilters();
            
            // Format time nicely
            syncText.innerText = `Synced: ${result.last_updated}`;
        } else {
            throw new Error(result.message || 'Unknown server error');
        }
    } catch (error) {
        console.error('Error fetching release notes:', error);
        syncText.innerText = 'Sync failed';
        showToast('Error: Could not sync release notes');
        renderErrorState(error.message);
    } finally {
        isFetching = false;
        toggleLoadingState(false);
    }
}

// Toggle visual loading states
function toggleLoadingState(loading) {
    if (loading) {
        refreshBtn.disabled = true;
        refreshSpinner.classList.add('spinning');
        document.querySelector('.status-indicator').className = 'status-indicator loading';
        if (releaseUpdates.length === 0) {
            renderSkeletonState();
        }
    } else {
        refreshBtn.disabled = false;
        refreshSpinner.classList.remove('spinning');
        document.querySelector('.status-indicator').className = 'status-indicator online';
    }
}

// Update stats overview count widgets
function updateStats() {
    const stats = {
        total: releaseUpdates.length,
        features: 0,
        changes: 0,
        issues: 0,
        deprecations: 0
    };

    releaseUpdates.forEach(update => {
        const type = update.type.toLowerCase();
        if (type.includes('feature')) {
            stats.features++;
        } else if (type.includes('issue') || type.includes('bug')) {
            stats.issues++;
        } else if (type.includes('deprecation')) {
            stats.deprecations++;
        } else if (type.includes('changed') || type.includes('change') || type.includes('update')) {
            stats.changes++;
        }
    });

    // Populate DOM values
    statTotal.innerText = stats.total;
    statFeatures.innerText = stats.features;
    statChanges.innerText = stats.changes;
    statIssues.innerText = stats.issues;
    statDeprecations.innerText = stats.deprecations;
}

// Apply Category & Keyword filter
function applyFilters() {
    filteredUpdates = releaseUpdates.filter(update => {
        // 1. Category Filter
        const type = update.type.toLowerCase();
        let matchesCategory = true;
        
        if (currentCategory !== 'all') {
            if (currentCategory === 'feature') {
                matchesCategory = type.includes('feature');
            } else if (currentCategory === 'changed') {
                matchesCategory = type.includes('changed') || type.includes('change') || type.includes('update');
            } else if (currentCategory === 'issue') {
                matchesCategory = type.includes('issue') || type.includes('bug');
            } else if (currentCategory === 'deprecation') {
                matchesCategory = type.includes('deprecation');
            } else if (currentCategory === 'announcement') {
                matchesCategory = type.includes('announcement') || (!type.includes('feature') && !type.includes('changed') && !type.includes('change') && !type.includes('issue') && !type.includes('bug') && !type.includes('deprecation'));
            }
        }

        // 2. Search Filter
        let matchesSearch = true;
        if (searchQuery) {
            const dateStr = update.date.toLowerCase();
            const textStr = update.text.toLowerCase();
            const typeStr = update.type.toLowerCase();
            matchesSearch = dateStr.includes(searchQuery) || textStr.includes(searchQuery) || typeStr.includes(searchQuery);
        }

        return matchesCategory && matchesSearch;
    });

    renderReleaseNotes();
}

// Render release notes grid
function renderReleaseNotes() {
    releasesContainer.innerHTML = '';

    if (filteredUpdates.length === 0) {
        renderEmptyState();
        return;
    }

    filteredUpdates.forEach(update => {
        const card = document.createElement('article');
        card.className = 'card release-card';
        card.setAttribute('data-id', update.id);

        // Normalize badge class name
        let badgeClass = 'announcement';
        const type = update.type.toLowerCase();
        if (type.includes('feature')) badgeClass = 'feature';
        else if (type.includes('changed') || type.includes('change')) badgeClass = 'changed';
        else if (type.includes('issue') || type.includes('bug')) badgeClass = 'issue';
        else if (type.includes('deprecation')) badgeClass = 'deprecation';

        card.innerHTML = `
            <div class="card-header">
                <span class="badge ${badgeClass}">${update.type}</span>
                <span class="card-date">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                        <line x1="16" y1="2" x2="16" y2="6"></line>
                        <line x1="8" y1="2" x2="8" y2="6"></line>
                        <line x1="3" y1="10" x2="21" y2="10"></line>
                    </svg>
                    ${update.date}
                </span>
            </div>
            <div class="card-body">
                ${update.html}
            </div>
            <div class="card-footer">
                <button class="btn btn-secondary copy-btn" title="Copy update details">
                    <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                    </svg>
                    <span>Copy Text</span>
                </button>
                <button class="btn btn-tweet share-btn" title="Draft and share on X/Twitter">
                    <svg viewBox="0 0 24 24" fill="currentColor">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                    </svg>
                    <span>Tweet</span>
                </button>
            </div>
        `;

        // Copy button action
        card.querySelector('.copy-btn').addEventListener('click', () => {
            const copyText = `BigQuery Release Note [${update.type}] (${update.date}):\n${update.text}\n\nRead more: ${update.link}`;
            navigator.clipboard.writeText(copyText)
                .then(() => showToast('Copied update details to clipboard!'))
                .catch(err => console.error('Failed to copy: ', err));
        });

        // Tweet button action
        card.querySelector('.share-btn').addEventListener('click', () => {
            openTweetModal(update);
        });

        releasesContainer.appendChild(card);
    });
}

// Render skeleton screen cards during load
function renderSkeletonState() {
    releasesContainer.innerHTML = '';
    for (let i = 0; i < 6; i++) {
        const card = document.createElement('div');
        card.className = 'skeleton-card';
        card.innerHTML = `
            <div class="skeleton-header">
                <div class="skeleton-pill"></div>
                <div class="skeleton-date"></div>
            </div>
            <div class="skeleton-line width-90"></div>
            <div class="skeleton-line width-100"></div>
            <div class="skeleton-line width-60"></div>
            <div class="skeleton-footer">
                <div class="skeleton-btn"></div>
                <div class="skeleton-btn"></div>
            </div>
        `;
        releasesContainer.appendChild(card);
    }
}

// Render empty state
function renderEmptyState() {
    releasesContainer.innerHTML = `
        <div class="empty-state card">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <h3>No release notes match</h3>
            <p>Try clearing your keywords or selection filters to browse more updates.</p>
            <button class="btn btn-secondary" onclick="clearAllFilters()">Clear Filters</button>
        </div>
    `;
}

// Render API error state
function renderErrorState(message) {
    releasesContainer.innerHTML = `
        <div class="empty-state card" style="border-color: rgba(239, 68, 68, 0.3);">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color: var(--color-deprecation);">
                <polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2"></polygon>
                <line x1="12" y1="8" x2="12" y2="12"></line>
                <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
            <h3>Feed Synchronization Error</h3>
            <p>${message || 'An error occurred while communicating with the server API.'}</p>
            <button class="btn btn-primary" onclick="fetchFeedData(true)">Retry Fetch</button>
        </div>
    `;
}

// Helper to clear filters
window.clearAllFilters = function() {
    searchInput.value = '';
    searchQuery = '';
    clearSearchBtn.style.display = 'none';
    currentCategory = 'all';
    
    document.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
    document.querySelector('.pill[data-category="all"]').classList.add('active');
    
    applyFilters();
};

// Clipboard toast popup helper
function showToast(message) {
    toastNotification.innerText = message;
    toastNotification.classList.add('show');
    
    setTimeout(() => {
        toastNotification.classList.remove('show');
    }, 3000);
}

// Calculate tweet length simulating Twitter's URL count of 23 chars
function calculateTweetLength(text) {
    const urlRegex = /https?:\/\/[^\s]+/g;
    const urlMatches = text.match(urlRegex) || [];
    const urlCount = urlMatches.length;
    
    // Remove links to count normal characters
    let plainLength = text.replace(urlRegex, '').length;
    // Add 23 chars for each URL link
    let totalLength = plainLength + (urlCount * 23);
    
    return totalLength;
}

// Open Tweet Modal and populate template content
function openTweetModal(update) {
    selectedUpdate = update;
    
    // Core parameters for compiling the tweet template
    const header = `📢 BigQuery [${update.type}] (${update.date}):\n`;
    const hashtags = `\n\n#BigQuery #GoogleCloud`;
    const detailsLink = `\n\nDetails: ${update.link}`;
    
    // X handles URLs as 23 characters. Calculate overhead.
    const urlLength = 23;
    const overheadText = header + hashtags + `\n\nDetails: `;
    const overheadCount = overheadText.length + urlLength;
    
    const maxTextAvailable = 280 - overheadCount;
    let mainText = update.text;
    
    // Truncate main update description if it crosses the limit
    if (mainText.length > maxTextAvailable) {
        mainText = mainText.substring(0, maxTextAvailable - 3) + '...';
    }
    
    // Formulate final draft
    const draftedTweet = `${header}${mainText}${detailsLink}${hashtags}`;
    
    // Set text to editor and open modal
    tweetTextarea.value = draftedTweet;
    updateCharCounter();
    
    tweetModal.classList.add('active');
    document.body.style.overflow = 'hidden'; // block background scrolling
    tweetTextarea.focus();
}

// Close Tweet modal
function closeTweetModal() {
    tweetModal.classList.remove('active');
    document.body.style.overflow = 'auto'; // restore scrolling
    selectedUpdate = null;
}

// Update character counter and color alerts
function updateCharCounter() {
    const text = tweetTextarea.value;
    const count = calculateTweetLength(text);
    
    charCounter.innerText = `${count} / 280`;
    
    // Styling states based on limits
    if (count > 280) {
        charCounter.className = 'char-counter danger';
        charLimitBadge.style.color = 'var(--color-deprecation)';
        publishTweetBtn.disabled = true;
    } else if (count > 250) {
        charCounter.className = 'char-counter warning';
        charLimitBadge.style.color = 'var(--color-changed)';
        publishTweetBtn.disabled = false;
    } else {
        charCounter.className = 'char-counter';
        charLimitBadge.style.color = 'var(--text-muted)';
        publishTweetBtn.disabled = false;
    }
}

// Redirect to Twitter/X tweet composer intent
function sendTweet() {
    const text = tweetTextarea.value;
    const count = calculateTweetLength(text);
    
    if (count > 280) {
        showToast("Cannot publish: tweet exceeds 280 characters limit.");
        return;
    }
    
    const twitterIntentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(twitterIntentUrl, '_blank', 'noopener,noreferrer');
    
    closeTweetModal();
}
