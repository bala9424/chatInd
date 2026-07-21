import React, { useState } from 'react';
import { useSocket } from '../context/SocketContext';
import { MessageSquare, User, MapPin, Calendar } from 'lucide-react';
import { COUNTRIES } from '../utils/countries';

export default function Login() {
  const { login, inactiveLoggedOut, loginError } = useSocket();
  const [username, setUsername] = useState('');
  const [gender, setGender] = useState('Male');
  const [age, setAge] = useState('20');
  const [country, setCountry] = useState('India');
  const [countrySearch, setCountrySearch] = useState('');
  const [showCountryDropdown, setShowCountryDropdown] = useState(false);
  const [state, setState] = useState('');
  const [bio, setBio] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!username.trim()) {
      setError('Please choose a nickname to join.');
      return;
    }
    if (username.length < 5 || username.length > 15) {
      setError('Nickname must be between 5 and 15 characters.');
      return;
    }
    // Remove special characters to keep usernames clean
    const cleanName = username.replace(/[^a-zA-Z0-9_]/g, '');
    if (!cleanName) {
      setError('Nickname must contain letters or numbers.');
      return;
    }

    // Gender Validation
    if (!gender || !['Male', 'Female'].includes(gender)) {
      setError('Please select/specify your gender.');
      return;
    }

    // Age Validation
    const parsedAge = parseInt(age, 10);
    if (isNaN(parsedAge) || parsedAge < 10 || parsedAge > 99) {
      setError('Age is mandatory and must be a number between 10 and 99.');
      return;
    }

    // Country Validation
    if (!country || !COUNTRIES.includes(country)) {
      setError('Country is mandatory. Please search and select your country.');
      return;
    }

    setError('');
    login({
      username: cleanName,
      gender,
      age: parsedAge,
      country,
      state: state.trim(),
      bio: bio.trim()
    });
  };

  const activeError = error || loginError;

  return (
    <div className="absolute inset-0 h-full w-full flex items-center justify-center bg-radial from-slate-900 via-slate-950 to-black px-4 py-8 overflow-y-auto">
      {/* Background neon glows */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-purple-600/10 rounded-full blur-3xl -z-10 animate-pulse"></div>
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-indigo-600/10 rounded-full blur-3xl -z-10 animate-pulse delay-700"></div>

      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch my-auto relative z-10">
        
        {/* LEFT COLUMN: Clean, premium platform Rules & Anti-Abuse warnings */}
        <div className="lg:col-span-5 bg-slate-900/40 backdrop-blur-xl border border-slate-800/40 rounded-2xl p-7 shadow-2xl flex flex-col justify-center">
          <h2 className="text-xl font-bold bg-gradient-to-r from-purple-400 to-indigo-400 bg-clip-text text-transparent mb-5 flex items-center gap-2">
            🛡️ Safe Chat Rules
          </h2>
          <div className="space-y-4">
            <div className="flex gap-3">
              <span className="text-purple-400 text-sm font-extrabold">01.</span>
              <p className="text-slate-300 text-xs leading-relaxed font-semibold">
                <strong className="text-purple-200">Anti-Spam Initial Limit:</strong> You cannot send more than 4 consecutive messages until the other stranger replies. Keep the window clear!
              </p>
            </div>
            <div className="flex gap-3">
              <span className="text-purple-400 text-sm font-extrabold">02.</span>
              <p className="text-slate-300 text-xs leading-relaxed font-semibold">
                <strong className="text-purple-200">Keep it Anonymous:</strong> Do not share personal emails, phone numbers, addresses or social profiles of anyone.
              </p>
            </div>
            <div className="flex gap-3">
              <span className="text-purple-400 text-sm font-extrabold">03.</span>
              <p className="text-slate-300 text-xs leading-relaxed font-semibold">
                <strong className="text-purple-200">Respect is Mandatory:</strong> Abuse, harassment, offensive slurs or hate speech will trigger a permanent device IP ban.
              </p>
            </div>
            <div className="flex gap-3">
              <span className="text-purple-400 text-sm font-extrabold">04.</span>
              <p className="text-slate-300 text-xs leading-relaxed font-semibold">
                <strong className="text-purple-200">Correct Profiles:</strong> Maintain correct Age, Gender, and location details to ensure optimal regional discoverability.
              </p>
            </div>
          </div>
          <div className="mt-8 p-3 bg-purple-950/20 border border-purple-900/40 rounded-xl">
            <p className="text-[10px] text-purple-300 leading-relaxed text-center font-bold">
              🚫 24/7 AI-Mod and IP bans active. Stay safe, be kind!
            </p>
          </div>

          {/* SEO Info Footer */}
          <div className="mt-6 text-center text-[10px] text-slate-500 leading-relaxed border-t border-slate-850 pt-4 font-normal">
            Looking for free chat alternatives like <strong>Omegle</strong>, <strong>Chatib</strong>, <strong>OmeTV</strong>, <strong>CooMeet</strong>, or <strong>Chathub</strong>? 
            <strong> ChatInd</strong> connects you instantly with verified online strangers matching your country and state location profiles. 
            Enjoy a 100% <strong>ads-free</strong>, <strong>smooth</strong>, and <strong>simple anonymous chat</strong> with zero logging and complete privacy protection.
          </div>
        </div>

        {/* RIGHT COLUMN: The Login Form */}
        <div className="lg:col-span-7 bg-slate-900/60 backdrop-blur-xl border border-slate-800/80 rounded-2xl p-8 shadow-2xl transition-all duration-300">
          
          {/* LOGO */}
          <div className="flex flex-col items-center mb-8">
            <div className="w-16 h-16 bg-gradient-to-tr from-purple-600 to-indigo-600 rounded-2xl flex items-center justify-center shadow-lg shadow-purple-500/20 mb-3 hover:scale-105 transition-transform duration-300">
              <MessageSquare className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-purple-400 via-pink-400 to-indigo-400 bg-clip-text text-transparent">
              ChatInd
            </h1>
            <p className="text-sm text-slate-400 mt-1 font-medium">Global Anonymous Stranger Chat</p>
          </div>

        {inactiveLoggedOut && (
          <div className="mb-6 p-3 rounded-lg bg-red-950/40 border border-red-800/40 text-center text-xs text-red-300 animate-bounce">
            ⚠️ You were logged out due to 15 minutes of inactivity.
          </div>
        )}

        {activeError && (
          <div className="mb-6 p-3 rounded-lg bg-red-950/45 border border-red-800/40 text-xs text-red-350 text-center font-semibold animate-pulse">
            {activeError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* NICKNAME */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-purple-400" /> Choose Nickname
            </label>
            <input
              type="text"
              placeholder="e.g. Stranger_99"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full bg-slate-950/80 border border-slate-800 rounded-lg px-4 py-2.5 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all font-medium"
            />
          </div>

          {/* GENDER */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Select Gender
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setGender('Male')}
                className={`py-2 px-4 rounded-lg flex items-center justify-center font-bold text-sm border transition-all ${
                  gender === 'Male'
                    ? 'bg-blue-600/20 border-blue-500 text-blue-300 shadow-md shadow-blue-500/10'
                    : 'bg-slate-950/40 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                ♂ Male
              </button>
              <button
                type="button"
                onClick={() => setGender('Female')}
                className={`py-2 px-4 rounded-lg flex items-center justify-center font-bold text-sm border transition-all ${
                  gender === 'Female'
                    ? 'bg-pink-600/20 border-pink-500 text-pink-300 shadow-md shadow-pink-500/10'
                    : 'bg-slate-950/40 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                ♀ Female
              </button>
            </div>
          </div>

          {/* AGE & COUNTRY (GRID) */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-purple-400" /> Age
              </label>
              <input
                type="number"
                min="10"
                max="99"
                placeholder="20"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full bg-slate-950/80 border border-slate-800 rounded-lg px-4 py-2.5 text-slate-100 placeholder-slate-600 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all font-medium text-sm"
              />
            </div>

            <div className="relative">
              <label className="block text-xs font-semibold text-slate-350 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-purple-400" /> Country
              </label>
              
              {showCountryDropdown && (
                <div 
                  className="fixed inset-0 z-40" 
                  onClick={() => setShowCountryDropdown(false)}
                />
              )}
              
              <div 
                className="w-full bg-slate-950/80 border border-slate-800 rounded-lg px-3 py-2.5 text-slate-300 focus-within:border-purple-500 transition-all font-medium flex items-center justify-between cursor-pointer relative z-50"
                onClick={() => setShowCountryDropdown(true)}
              >
                <input
                  type="text"
                  placeholder="Type to search country..."
                  value={showCountryDropdown ? countrySearch : country}
                  onChange={(e) => {
                    setCountrySearch(e.target.value);
                  }}
                  onFocus={() => setShowCountryDropdown(true)}
                  className="bg-transparent w-full text-slate-200 focus:outline-none placeholder-slate-600 text-sm font-medium"
                />
                <span className="text-slate-500 text-[10px]">▼</span>
              </div>
              
              {showCountryDropdown && (
                <div className="absolute left-0 right-0 mt-1 bg-slate-950 border border-slate-800 rounded-lg max-h-60 overflow-y-auto z-50 shadow-2xl scrollbar-thin divide-y divide-slate-900/60 animate-fadeIn">
                  {(() => {
                    const matches = COUNTRIES.filter(c => 
                      c.toLowerCase().includes(countrySearch.toLowerCase())
                    );
                    if (matches.length === 0) {
                      return <div className="p-3 text-xs text-slate-600 font-medium bg-slate-950">No countries found</div>;
                    }
                    return matches.map(c => (
                      <div
                        key={c}
                        onClick={() => {
                          setCountry(c);
                          setCountrySearch('');
                          setShowCountryDropdown(false);
                        }}
                        className={`p-2.5 text-xs text-slate-300 hover:bg-purple-950/40 hover:text-purple-300 transition-colors cursor-pointer font-medium bg-slate-950 ${
                          country === c ? 'bg-purple-950/20 text-purple-300 font-semibold' : ''
                        }`}
                      >
                        {c}
                      </div>
                    ));
                  })()}
                </div>
              )}
            </div>
          </div>

          {/* STATE / REGION (OPTIONAL) */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              State / Region <span className="text-slate-500 lowercase font-normal">(optional)</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Delhi, California"
              value={state}
              onChange={(e) => setState(e.target.value)}
              className="w-full bg-slate-950/80 border border-slate-800 rounded-lg px-4 py-2 text-slate-100 placeholder-slate-650 focus:outline-none focus:border-purple-500 transition-all text-sm font-medium"
            />
          </div>

          {/* SUBMIT BUTTON */}
          <button
            type="submit"
            className="w-full mt-4 bg-gradient-to-r from-purple-600 to-indigo-650 hover:from-purple-500 hover:to-indigo-500 text-white font-bold py-3 px-4 rounded-lg shadow-lg hover:shadow-purple-500/20 active:translate-y-[1px] transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer"
          >
            Start Chatting Now
          </button>
        </form>
      </div>
    </div>
  </div>
  );
}
