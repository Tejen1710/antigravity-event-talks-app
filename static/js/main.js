// State Management
let updates = [];
let filteredUpdates = [];
let activeFilter = 'all';
let searchQuery = '';
let currentTweetUpdate = null;

// DOM Elements
const releaseGrid = document.getElementById('release-grid');
const feedLoader = document.getElementById('feed-loader');
const emptyState = document.getElementById('empty-state');
const btnRefresh = document.getElementById('btn-refresh');
const spinnerIcon = document.getElementById('spinner-icon');
const searchInput = document.getElementById('search-input');
const syncTimeLabel = document.getElementById('sync-time-label');
const btnThemeToggle = document.getElementById('btn-theme-toggle');
const btnExport = document.getElementById('btn-export');

// Counts DOM
const countAll = document.getElementById('count-all');
const countFeature = document.getElementById('count-feature');
const countChange = document.getElementById('count-change');
const countDeprecation = document.getElementById('count-deprecation');

// Filter Pills
const filterPills = document.querySelectorAll('.filter-pill');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const tweetTextInput = document.getElementById('tweet-text-input');
const btnCloseModal = document.getElementById('btn-close-modal');
const btnCancelTweet = document.getElementById('btn-cancel-tweet');
const btnSendTweet = document.getElementById('btn-send-tweet');
const charCountLabel = document.getElementById('char-count-label');
const charProgressFill = document.getElementById('char-progress-fill');

// Toast Element
const toast = document.getElementById('toast');
const toastMessage = document.getElementById('toast-message');

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    // Load saved theme
    const savedTheme = localStorage.getItem('theme') || 'dark';
    if (savedTheme === 'light') {
        document.body.classList.add('light-theme');
    }
    fetchReleaseNotes(false);
    setupEventListeners();
});

// Event Listeners Setup
function setupEventListeners() {
    // Refresh/Sync button
    btnRefresh.addEventListener('click', () => {
        fetchReleaseNotes(true);
    });

    // Theme Toggle button
    btnThemeToggle.addEventListener('click', () => {
        document.body.classList.toggle('light-theme');
        const isLight = document.body.classList.contains('light-theme');
        localStorage.setItem('theme', isLight ? 'light' : 'dark');
        showToast(isLight ? 'Switched to Light Theme' : 'Switched to Dark Theme');
    });

    // Export CSV button
    btnExport.addEventListener('click', () => {
        exportToCSV();
    });

    // Search bar
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase().trim();
        applyFiltersAndSearch();
    });

    // Filter pills click
    filterPills.forEach(pill => {
        pill.addEventListener('click', () => {
            filterPills.forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            activeFilter = pill.getAttribute('data-filter');
            applyFiltersAndSearch();
        });
    });

    // View All Navigation Button
    document.getElementById('btn-view-all').addEventListener('click', () => {
        // Reset filters
        filterPills.forEach(p => p.classList.remove('active'));
        document.getElementById('pill-all').classList.add('active');
        activeFilter = 'all';
        searchInput.value = '';
        searchQuery = '';
        applyFiltersAndSearch();
    });

    // Tweet Modal Character Count
    tweetTextInput.addEventListener('input', updateCharCount);

    // Modal Action Buttons
    btnCloseModal.addEventListener('click', hideTweetModal);
    btnCancelTweet.addEventListener('click', hideTweetModal);
    btnSendTweet.addEventListener('click', executeTweet);

    // Close modal on escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !tweetModal.classList.contains('hidden')) {
            hideTweetModal();
        }
    });

    // Close modal if clicked outside
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) {
            hideTweetModal();
        }
    });
}

// Fetch Release Notes from API
async function fetchReleaseNotes(forceRefresh = false) {
    toggleLoading(true);
    
    const url = `/api/notes${forceRefresh ? '?refresh=true' : ''}`;
    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`Failed to fetch updates (${response.status})`);
        }
        
        const result = await response.json();
        
        if (result.status === 'success') {
            updates = result.updates;
            
            // Format and update last updated time
            const lastUpdatedDate = new Date(result.last_updated);
            syncTimeLabel.textContent = `Synced: ${formatTime(lastUpdatedDate)}`;
            
            // Render
            updateFilterCounts();
            applyFiltersAndSearch();
            
            if (forceRefresh) {
                showToast('Release notes synced successfully!');
            }
        } else {
            throw new Error(result.message || 'Unknown server error');
        }
    } catch (error) {
        console.error(error);
        showToast(`Sync Failed: ${error.message}`);
        // If we don't have any updates currently loaded, show empty state
        if (updates.length === 0) {
            releaseGrid.innerHTML = '';
            emptyState.classList.remove('hidden');
        }
    } finally {
        toggleLoading(false);
    }
}

// Toggle loading state animations
function toggleLoading(isLoading) {
    if (isLoading) {
        btnRefresh.classList.add('spinning');
        btnRefresh.disabled = true;
        
        // Show loader if no cards exist yet
        if (updates.length === 0) {
            feedLoader.classList.remove('hidden');
            releaseGrid.classList.add('hidden');
            emptyState.classList.add('hidden');
        }
    } else {
        btnRefresh.classList.remove('spinning');
        btnRefresh.disabled = false;
        feedLoader.classList.add('hidden');
        releaseGrid.classList.remove('hidden');
    }
}

// Update badges counts in the sidebar
function updateFilterCounts() {
    const counts = {
        all: updates.length,
        feature: 0,
        change: 0,
        deprecation: 0
    };

    updates.forEach(item => {
        const type = item.type.toLowerCase();
        if (type.includes('feature')) counts.feature++;
        else if (type.includes('change')) counts.change++;
        else if (type.includes('deprecation') || type.includes('breaking')) counts.deprecation++;
    });

    countAll.textContent = counts.all;
    countFeature.textContent = counts.feature;
    countChange.textContent = counts.change;
    countDeprecation.textContent = counts.deprecation;
}

// Apply Selected Filter and Search Query
function applyFiltersAndSearch() {
    let filtered = [...updates];

    // 1. Filter by Category
    if (activeFilter !== 'all') {
        filtered = filtered.filter(item => {
            const type = item.type.toLowerCase();
            if (activeFilter === 'feature') return type.includes('feature');
            if (activeFilter === 'change') return type.includes('change');
            if (activeFilter === 'deprecation') return type.includes('deprecation') || type.includes('breaking');
            return false;
        });
    }

    // 2. Filter by Search Query
    if (searchQuery) {
        filtered = filtered.filter(item => {
            const inDate = item.date.toLowerCase().includes(searchQuery);
            const inType = item.type.toLowerCase().includes(searchQuery);
            const inContent = item.content_text.toLowerCase().includes(searchQuery);
            return inDate || inType || inContent;
        });
    }

    filteredUpdates = filtered;
    renderGrid(filtered);
}

// Render the grid of cards
function renderGrid(items) {
    releaseGrid.innerHTML = '';
    
    if (items.length === 0) {
        emptyState.classList.remove('hidden');
        return;
    }
    
    emptyState.classList.add('hidden');
    
    items.forEach((item, index) => {
        const card = createCardElement(item, index);
        releaseGrid.appendChild(card);
    });
}

// Create individual card elements
function createCardElement(item, index) {
    const card = document.createElement('article');
    card.className = 'release-card';
    card.setAttribute('data-type', getPrimaryTypeClass(item.type));
    // Apply animation delay for list stagger effect
    card.style.animationDelay = `${index * 0.05}s`;
    
    // Header
    const header = document.createElement('div');
    header.className = 'card-header';
    
    const date = document.createElement('span');
    date.className = 'card-date';
    date.textContent = item.date;
    
    const badge = document.createElement('span');
    badge.className = `card-badge ${getBadgeClass(item.type)}`;
    badge.textContent = item.type;
    
    header.appendChild(date);
    header.appendChild(badge);
    
    // Body (contains standard Cloud Feed HTML)
    const body = document.createElement('div');
    body.className = 'card-body';
    body.innerHTML = item.content_html;
    
    // Actions Footer
    const footer = document.createElement('div');
    footer.className = 'card-footer';
    
    const docBtn = document.createElement('button');
    docBtn.className = 'btn-card-action';
    docBtn.innerHTML = `
        <svg class="btn-card-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
            <polyline points="15 3 21 3 21 9"></polyline>
            <line x1="10" y1="14" x2="21" y2="3"></line>
        </svg>
        Docs
    `;
    docBtn.addEventListener('click', () => {
        window.open(item.link, '_blank');
    });
    
    const tweetBtn = document.createElement('button');
    tweetBtn.className = 'btn-card-action tweet-btn';
    tweetBtn.innerHTML = `
        <svg class="btn-card-icon" viewBox="0 0 24 24" fill="currentColor">
            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"></path>
        </svg>
        Tweet
    `;
    tweetBtn.addEventListener('click', () => {
        openTweetModal(item);
    });
    
    const copyBtn = document.createElement('button');
    copyBtn.className = 'btn-card-action copy-btn';
    copyBtn.innerHTML = `
        <svg class="btn-card-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
        </svg>
        Copy
    `;
    copyBtn.addEventListener('click', () => {
        copyToClipboard(item);
    });
    
    footer.appendChild(docBtn);
    footer.appendChild(tweetBtn);
    footer.appendChild(copyBtn);
    
    card.appendChild(header);
    card.appendChild(body);
    card.appendChild(footer);
    
    return card;
}

// Helpers for Classes and Tags
function getPrimaryTypeClass(type) {
    const lower = type.toLowerCase();
    if (lower.includes('feature')) return 'Feature';
    if (lower.includes('change')) return 'Change';
    if (lower.includes('deprecation') || lower.includes('breaking')) return 'Deprecation';
    return 'Other';
}

function getBadgeClass(type) {
    const lower = type.toLowerCase();
    if (lower.includes('feature')) return 'feature';
    if (lower.includes('change')) return 'change';
    if (lower.includes('deprecation') || lower.includes('breaking')) return 'deprecation';
    return 'other';
}

// Open Tweet Modal
function openTweetModal(item) {
    currentTweetUpdate = item;
    tweetTextInput.value = item.tweet_text;
    updateCharCount();
    
    tweetModal.classList.remove('hidden');
    // Allow animation to kick in
    setTimeout(() => {
        tweetModal.classList.add('active');
        tweetTextInput.focus();
        // Set cursor to end of text
        tweetTextInput.setSelectionRange(tweetTextInput.value.length, tweetTextInput.value.length);
    }, 10);
}

// Hide Tweet Modal
function hideTweetModal() {
    tweetModal.classList.remove('active');
    setTimeout(() => {
        tweetModal.classList.add('hidden');
        currentTweetUpdate = null;
    }, 300);
}

// Update live character count and validation inside Tweet Modal
function updateCharCount() {
    const length = tweetTextInput.value.length;
    charCountLabel.textContent = length;
    
    const percentage = Math.min((length / 280) * 100, 100);
    charProgressFill.style.width = `${percentage}%`;
    
    // Visual indicators for limits
    if (length > 280) {
        charCountLabel.className = 'char-count danger';
        charProgressFill.className = 'char-progress-fill danger';
        btnSendTweet.disabled = true;
    } else if (length >= 250) {
        charCountLabel.className = 'char-count warning';
        charProgressFill.className = 'char-progress-fill warning';
        btnSendTweet.disabled = false;
    } else {
        charCountLabel.className = 'char-count';
        charProgressFill.className = 'char-progress-fill';
        btnSendTweet.disabled = false;
    }
}

// Direct Web Intent trigger to Twitter/X
function executeTweet() {
    if (!currentTweetUpdate) return;
    
    const text = tweetTextInput.value;
    if (text.length > 280) {
        showToast('Tweet exceeds character limit.');
        return;
    }
    
    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
    hideTweetModal();
    showToast('Redirected to Twitter composer.');
}

// Toast Helper
function showToast(message) {
    toastMessage.textContent = message;
    toast.classList.remove('hidden');
    // Force reflow
    toast.offsetHeight;
    toast.classList.add('show');
    
    // Clear existing timer if any
    if (window.toastTimeout) {
        clearTimeout(window.toastTimeout);
    }
    
    window.toastTimeout = setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => {
            toast.classList.add('hidden');
        }, 300);
    }, 3000);
}

// Helper: Format Time
function formatTime(date) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + 
           ' (' + date.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ')';
}

// Export Filtered Release Notes to CSV File
function exportToCSV() {
    if (filteredUpdates.length === 0) {
        showToast('No updates to export.');
        return;
    }
    
    const headers = ["Date", "Type", "Content Text", "Link", "Tweet Text"];
    const rows = filteredUpdates.map(item => [
        item.date,
        item.type,
        item.content_text,
        item.link,
        item.tweet_text
    ]);
    
    // Convert matrix rows to properly escaped CSV format
    let csvContent = headers.map(h => `"${h.replace(/"/g, '""')}"`).join(",") + "\r\n";
    rows.forEach(row => {
        csvContent += row.map(val => `"${(val || '').replace(/"/g, '""')}"`).join(",") + "\r\n";
    });
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `bq_releases_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    showToast(`Exported ${filteredUpdates.length} releases to CSV!`);
}

// Copy release note summary and link to clipboard
async function copyToClipboard(item) {
    const textToCopy = `${item.type} (${item.date}): ${item.content_text}\n\nRead more: ${item.link}`;
    try {
        await navigator.clipboard.writeText(textToCopy);
        showToast('Copied update to clipboard!');
    } catch (err) {
        console.error('Failed to copy: ', err);
        // Fallback for older/sandboxed browsers
        const textarea = document.createElement('textarea');
        textarea.value = textToCopy;
        document.body.appendChild(textarea);
        textarea.select();
        try {
            document.execCommand('copy');
            showToast('Copied update to clipboard!');
        } catch (e) {
            showToast('Failed to copy text.');
        }
        document.body.removeChild(textarea);
    }
}
