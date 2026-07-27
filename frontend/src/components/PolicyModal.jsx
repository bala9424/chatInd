import React from 'react';
import { X, Shield, Lock, FileText } from 'lucide-react';

export default function PolicyModal({ type, onClose }) {
  if (!type) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-800 bg-slate-950/50">
          <div className="flex items-center gap-2 text-purple-400 font-bold text-lg">
            {type === 'privacy' && <Lock className="w-5 h-5 text-purple-400" />}
            {type === 'terms' && <FileText className="w-5 h-5 text-purple-400" />}
            {type === 'safety' && <Shield className="w-5 h-5 text-purple-400" />}
            <span>
              {type === 'privacy' && 'Privacy Policy & Zero-Log Promise'}
              {type === 'terms' && 'Terms of Service & User Agreement'}
              {type === 'safety' && 'Stranger Chat Safety Guidelines'}
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto text-slate-300 text-xs leading-relaxed space-y-4 font-normal">
          {type === 'privacy' && (
            <>
              <p><strong>Effective Date: July 2026</strong></p>
              <h3 className="text-sm font-bold text-purple-300">1. Zero-Persistence Privacy Guarantee</h3>
              <p>ChatInd is engineered as a zero-persistence 1-on-1 random stranger chat platform. We do not store, log, record, or sell your chat logs, IP addresses, or personal messages to any third-party database. Messages reside purely in temporary server memory during active sessions and are permanently purged upon room closure.</p>
              
              <h3 className="text-sm font-bold text-purple-300">2. Local Storage Usage</h3>
              <p>We use browser <code>localStorage</code> strictly for maintaining your chosen nickname, age, gender, and country settings to provide a seamless multi-tab experience. No tracking cookies are used to profile your external browser activity.</p>
              
              <h3 className="text-sm font-bold text-purple-300">3. Moderation & Abuse Reporting</h3>
              <p>To enforce safe community interactions, automated 24/7 AI moderation systems analyze active room messages strictly for harassment, slurs, and explicit illegal material. Severe violators trigger device IP bans without storing private conversation logs.</p>
            </>
          )}

          {type === 'terms' && (
            <>
              <p><strong>Effective Date: July 2026</strong></p>
              <h3 className="text-sm font-bold text-purple-300">1. Age Requirement & Restrictions</h3>
              <p>You must be at least 18 years of age (or legal adulthood in your jurisdiction) to use ChatInd. Minors under the age of 13 are strictly prohibited from accessing this random stranger chat platform.</p>
              
              <h3 className="text-sm font-bold text-purple-300">2. Prohibited Conduct</h3>
              <p>By accessing ChatInd, you agree not to: (a) harass, stalk, threaten, or intimidate strangers; (b) share sexually explicit content or non-consensual imagery; (c) spam, promote commercial links, or broadcast bot messages; (d) attempt to reverse-engineer platform servers.</p>
              
              <h3 className="text-sm font-bold text-purple-300">3. Termination of Service</h3>
              <p>ChatInd reserves the right to immediately terminate access or issue device IP bans for any user violating these terms without prior notice.</p>
            </>
          )}

          {type === 'safety' && (
            <>
              <p><strong>Stay Safe While Talking to Strangers</strong></p>
              <h3 className="text-sm font-bold text-purple-300">1. Protect Your Personal Identity</h3>
              <p>Never reveal your full legal name, phone number, physical home address, financial information, password, or private social media handles to strangers online.</p>
              
              <h3 className="text-sm font-bold text-purple-300">2. Beware of Scams & Phishing Links</h3>
              <p>Do not click external URLs sent by strangers claiming to offer free gifts, financial opportunities, or external webcam links. ChatInd staff will never message you asking for credentials.</p>
              
              <h3 className="text-sm font-bold text-purple-300">3. Instant Disconnect & Block</h3>
              <p>If another stranger makes you uncomfortable or violates community rules, click "Next / End Chat" immediately to block communication.</p>
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/50 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-purple-600 hover:bg-purple-500 text-white font-semibold text-xs rounded-lg transition-colors cursor-pointer"
          >
            I Understand
          </button>
        </div>

      </div>
    </div>
  );
}
