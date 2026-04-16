// Storage module with lz-string compression
export class Storage {
    constructor() {
        // Load settings first before calling getSetting
        this.settings = this.loadSettings();
        this.compressionEnabled = this.getSetting('compression', false);
        this.messages = this.loadMessages();
    }

    // Set compression setting
    setCompression(enabled) {
        this.compressionEnabled = enabled;
        this.saveSetting('compression', enabled);
    }

    // Load messages from localStorage
    loadMessages() {
        try {
            const data = localStorage.getItem('swift_messages');
            if (!data) return [];

            if (this.compressionEnabled) {
                const decompressed = LZString.decompressFromUTF16(data);
                return JSON.parse(decompressed) || [];
            }
            return JSON.parse(data) || [];
        } catch (e) {
            console.error('Error loading messages:', e);
            return [];
        }
    }

    // Save messages to localStorage
    saveMessages(messages) {
        try {
            this.messages = messages;
            const json = JSON.stringify(messages);

            if (this.compressionEnabled) {
                const compressed = LZString.compressToUTF16(json);
                localStorage.setItem('swift_messages', compressed);
            } else {
                localStorage.setItem('swift_messages', json);
            }
            return true;
        } catch (e) {
            console.error('Error saving messages:', e);
            return false;
        }
    }

    // Add a single message
    addMessage(message) {
        const exists = this.messages.findIndex(m => m.id === message.id);
        if (exists >= 0) {
            this.messages[exists] = message;
        } else {
            this.messages.push(message);
        }
        this.saveMessages(this.messages);
        return message;
    }

    // Remove a message
    removeMessage(id) {
        this.messages = this.messages.filter(m => m.id !== id);
        this.saveMessages(this.messages);
    }

    // Get all messages
    getMessages() {
        return [...this.messages];
    }

    // Get message by ID
    getMessage(id) {
        return this.messages.find(m => m.id === id);
    }

    // Clear all messages
    clearMessages() {
        this.messages = [];
        localStorage.removeItem('swift_messages');
    }

    // Save setting
    saveSetting(key, value) {
        try {
            const settings = this.loadSettings();
            settings[key] = value;
            localStorage.setItem('swift_settings', JSON.stringify(settings));
            this.settings = settings;
            return true;
        } catch (e) {
            console.error('Error saving setting:', e);
            return false;
        }
    }

    // Load settings
    loadSettings() {
        try {
            const data = localStorage.getItem('swift_settings');
            return data ? JSON.parse(data) : this.getDefaultSettings();
        } catch (e) {
            return this.getDefaultSettings();
        }
    }

    // Get setting
    getSetting(key, defaultValue = null) {
        return this.settings[key] ?? defaultValue;
    }

    // Get all settings
    getSettings() {
        return { ...this.settings };
    }

    // Default settings
    getDefaultSettings() {
        return {
            compression: false,
            structuringThreshold: 10000,
            highRiskCountries: ['IR', 'KP', 'AF', 'SY', 'MM', 'BY', 'RU'],
            defaultView: 'topology'
        };
    }

    // Export all data as JSON
    exportData() {
        return {
            messages: this.messages,
            settings: this.settings,
            exportedAt: new Date().toISOString()
        };
    }

    // Import data from JSON
    importData(data) {
        try {
            if (data.messages && Array.isArray(data.messages)) {
                this.messages = data.messages;
                this.saveMessages(this.messages);
            }
            if (data.settings) {
                this.settings = { ...this.getDefaultSettings(), ...data.settings };
                localStorage.setItem('swift_settings', JSON.stringify(this.settings));
            }
            return true;
        } catch (e) {
            console.error('Error importing data:', e);
            return false;
        }
    }

    // Get storage stats
    getStorageStats() {
        const messages = localStorage.getItem('swift_messages');
        const settings = localStorage.getItem('swift_settings');

        return {
            messagesSize: messages ? new Blob([messages]).size : 0,
            settingsSize: settings ? new Blob([settings]).size : 0,
            messageCount: this.messages.length,
            compressionEnabled: this.compressionEnabled
        };
    }
}