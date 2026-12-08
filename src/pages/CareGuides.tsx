import React, { useState, useEffect } from "react";
import { Search, PlayCircle, BookOpen, Clock, Tag, X, Heart, Loader2, Plus, ImagePlus } from "lucide-react";
import { apiFetch } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { fileToDataUrl } from "../lib/imageUtils";

export function CareGuides() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'Admin' || user?.accountType === 'admin';
  const isDoctor = isAdmin || user?.isDoctor || user?.accountType === 'doctor' || user?.role === 'Medical Expert';
  const [activeCategory, setActiveCategory] = useState("All");
  const [selectedGuide, setSelectedGuide] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [savedGuides, setSavedGuides] = useState<string[]>([]);
  const [guides, setGuides] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  
  // New Guide State
  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");
  const [newCategory, setNewCategory] = useState("Autism Support");
  const [newType, setNewType] = useState("Article");
  const [newMin, setNewMin] = useState("5 min");
  const [newImg, setNewImg] = useState("");
  const [isCustomCategory, setIsCustomCategory] = useState(false);

  const defaultCategories = ["Autism Support", "Sensory Processing", "Behavioral", "Communication"];
  const dynamicCategories = Array.from(new Set(guides.map(g => g.category).filter(c => c && !defaultCategories.includes(c))));
  const allCategories = ["All", ...defaultCategories, ...dynamicCategories, "Saved"];

  const fetchGuides = async () => {
    try {
      const data = await apiFetch('/guides');
      setGuides(data);
    } catch (error) {
      console.error("Failed to fetch guides", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.email) {
      const saved = localStorage.getItem(`savedGuides_${user.email}`);
      if (saved) {
        try {
          setSavedGuides(JSON.parse(saved));
        } catch (e) { }
      } else {
        setSavedGuides([]);
      }
    }
    fetchGuides();
  }, [user?.email]);

  const handleCreateGuide = async () => {
    if (!newTitle || !newContent) return;
    
    let finalImg = newImg;
    let videoId = undefined;
    
    if (newType === 'Video' && newImg) {
      // Try to extract YouTube ID
      const ytMatch = newImg.match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/i);
      if (ytMatch && ytMatch[1]) {
        videoId = ytMatch[1];
        finalImg = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
      }
    }
    
    if (!finalImg && newType !== 'Video') {
      finalImg = `https://picsum.photos/seed/${Math.random()}/800/600`;
    }

    try {
      await apiFetch("/guides", {
        method: "POST",
        body: JSON.stringify({
          title: newTitle,
          content: newContent,
          category: newCategory,
          type: newType,
          min: newMin,
          img: finalImg,
          videoId: videoId,
          author: user?.name || "Medical Expert"
        }),
      });
      setShowCreateModal(false);
      setNewTitle("");
      setNewContent("");
      setNewImg("");
      fetchGuides();
    } catch (e) {
      console.error(e);
    }
  };

  const toggleSaveGuide = (e: React.MouseEvent, title: string) => {
    e.stopPropagation();
    if (!user?.email) return;
    setSavedGuides(prev => {
      const newSaved = prev.includes(title) ? prev.filter(t => t !== title) : [...prev, title];
      localStorage.setItem(`savedGuides_${user.email}`, JSON.stringify(newSaved));
      return newSaved;
    });
  };

  const filteredGuides = guides.filter(g => {
    const matchesCategory = activeCategory === "All" || 
                           (activeCategory === "Saved" ? savedGuides.includes(g.title) : g.category === activeCategory);
    const matchesSearch = g.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          (g.content && g.content.toLowerCase().includes(searchQuery.toLowerCase())) ||
                          (g.author && g.author.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSearch;
  });

  const searchSuggestions = searchQuery ? guides.filter(g => g.title.toLowerCase().includes(searchQuery.toLowerCase())).slice(0, 5) : [];

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8 animate-in fade-in duration-500" onClick={() => setShowSuggestions(false)}>
      <header className="bg-slate-900 border border-slate-800 shadow-xl text-white p-8 rounded-2xl relative">
        <div className="relative z-10 w-full flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
          <div className="max-w-2xl w-full">
            <h1 className="text-3xl font-bold tracking-tight mb-2">Expert Care Guides</h1>
            <p className="text-slate-300 text-lg mb-6">Doctor-authored, evidence-based strategies for home care.</p>
            <div className="relative" onClick={(e) => e.stopPropagation()}>
              <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input 
                type="text" 
                placeholder="Search guides, techniques, or topics..." 
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowSuggestions(true);
                }}
                onFocus={() => setShowSuggestions(true)}
                className="w-full pl-12 pr-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 backdrop-blur-sm shadow-inner"
              />
              {showSuggestions && searchSuggestions.length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-xl shadow-xl overflow-hidden z-50 border border-slate-100">
                  {searchSuggestions.map((suggestion, idx) => (
                    <div 
                      key={idx} 
                      className="px-4 py-3 text-slate-700 hover:bg-slate-50 cursor-pointer border-b border-slate-50 last:border-0 flex items-center gap-3"
                      onClick={() => {
                        setSearchQuery(suggestion.title);
                        setShowSuggestions(false);
                        setSelectedGuide(suggestion);
                      }}
                    >
                      <BookOpen className="w-4 h-4 text-slate-400" />
                      <span>{suggestion.title}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          {isDoctor && (
            <button 
              onClick={() => setShowCreateModal(true)}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl font-medium shadow-lg shadow-indigo-500/30 transition-all flex items-center gap-2"
            >
              <Plus className="w-5 h-5" /> Create Guide
            </button>
          )}
        </div>
        <div className="absolute inset-0 overflow-hidden rounded-2xl pointer-events-none">
          <div className="absolute top-0 right-0 p-8 opacity-10 transform translate-x-1/4 -translate-y-1/4">
            <BookOpen className="w-64 h-64 text-indigo-500" />
          </div>
        </div>
      </header>

      <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
        {allCategories.map((cat) => (
          <button 
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`whitespace-nowrap px-4 py-2 rounded-full text-sm font-medium transition-colors shadow-sm ${
              activeCategory === cat ? "bg-indigo-600 text-white shadow-indigo-200" : "glass-card text-slate-600 hover:bg-slate-50"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredGuides.map((guide, i) => (
          <div 
            key={i} 
            onClick={() => setSelectedGuide(guide)}
            className="glass-card rounded-xl shadow-sm overflow-hidden hover:shadow-md transition-shadow group cursor-pointer flex flex-col relative"
          >
            {(isAdmin || (user?.name === guide.author && guide.author)) && (
              <button 
                onClick={async (e) => {
                  e.stopPropagation();
                  try {
                    await apiFetch(`/guides/${guide._id || guide.id}`, { method: 'DELETE' });
                    fetchGuides();
                  } catch (err) {
                    console.error(err);
                  }
                }}
                className="absolute top-3 left-3 z-10 p-2 bg-white/80 backdrop-blur rounded-full hover:bg-red-50 text-slate-400 hover:text-red-500 shadow-sm transition-all"
                title="Delete your guide"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button 
              onClick={(e) => toggleSaveGuide(e, guide.title)}
              className="absolute top-3 right-3 z-10 p-2 bg-white/80 backdrop-blur rounded-full hover:bg-white shadow-sm transition-all"
            >
              <Heart className={`w-4 h-4 ${savedGuides.includes(guide.title) ? "fill-rose-500 text-rose-500" : "text-slate-400"}`} />
            </button>
            <div className="h-40 relative overflow-hidden bg-slate-100">
              <img src={guide.img} alt={guide.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
              {guide.type === 'Video' && (
                <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                  <PlayCircle className="w-12 h-12 text-white opacity-80" />
                </div>
              )}
            </div>
            <div className="p-5 flex flex-col flex-1 bg-white/60">
              <div className="flex gap-2 mb-2 text-xs font-semibold">
                <span className="flex items-center gap-1 text-slate-500"><Tag className="w-3 h-3 text-indigo-400" /> {guide.type}</span>
                <span className="text-slate-300">•</span>
                <span className="flex items-center gap-1 text-slate-500"><Clock className="w-3 h-3 text-indigo-400" /> {guide.min}</span>
              </div>
              <h3 className="font-bold text-slate-900 leading-tight mb-4 group-hover:text-indigo-600 transition-colors">
                {guide.title}
              </h3>
              <div className="mt-auto flex items-center gap-2">
                <div className="w-6 h-6 bg-indigo-100 rounded-full flex items-center justify-center text-indigo-600 text-xs font-bold">{guide.author ? guide.author.charAt(0) : "Dr"}</div>
                <span className="text-xs text-slate-500">By {guide.author || "Medical Expert"}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {selectedGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between p-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold bg-indigo-100 text-indigo-700 px-2 py-1 rounded">
                  {selectedGuide.category}
                </span>
                <h3 className="font-bold text-slate-900 line-clamp-1">{selectedGuide.title}</h3>
              </div>
              <div className="flex items-center gap-2">
                <button 
                  onClick={(e) => toggleSaveGuide(e, selectedGuide.title)}
                  className="p-1 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  <Heart className={`w-5 h-5 ${savedGuides.includes(selectedGuide.title) ? "fill-rose-500 text-rose-500" : "text-slate-400"}`} />
                </button>
                <button 
                  onClick={() => setSelectedGuide(null)}
                  className="p-1 hover:bg-slate-100 rounded-lg transition-colors text-slate-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="p-6 overflow-y-auto">
              {selectedGuide.type === 'Video' ? (
                <div className="space-y-4">
                  <div className="aspect-video bg-slate-900 rounded-xl overflow-hidden relative group">
                    <iframe 
                      width="100%" 
                      height="100%" 
                      src={`https://www.youtube-nocookie.com/embed/${selectedGuide.videoId || ''}?autoplay=1`} 
                      title="Video player" 
                      frameBorder="0" 
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" 
                      allowFullScreen
                      className="w-full h-full"
                    ></iframe>
                  </div>
                  {selectedGuide.content && (
                    <p className="text-slate-700 leading-relaxed mt-4">
                      {selectedGuide.content}
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <img src={selectedGuide.img} alt={selectedGuide.title} className="w-full h-64 object-cover rounded-xl mb-6" />
                  <p className="text-slate-700 leading-relaxed">
                    {selectedGuide.content || `This is a comprehensive guide to help you manage ${selectedGuide.title.toLowerCase()}. Wait for further instructions from your medical provider or use these evidence-based techniques to ease symptoms.`}
                  </p>
                  <div className="p-4 bg-indigo-50 border border-indigo-100 rounded-lg text-indigo-800 text-sm mt-6">
                    <strong>Note:</strong> Content is authored and verified by {selectedGuide.author || "medical professionals"}. Always seek direct medical advice for acute situations.
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between p-4 border-b border-slate-100">
              <h3 className="font-bold text-slate-900">Create New Care Guide</h3>
              <button 
                onClick={() => setShowCreateModal(false)}
                className="p-1 hover:bg-slate-100 rounded-lg transition-colors text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Title</label>
                <input 
                  type="text" 
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-indigo-500"
                  placeholder="e.g. Managing Sensory Overload"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="flex items-center justify-between text-sm font-medium text-slate-700 mb-1">
                    Category
                    <button type="button" onClick={() => setIsCustomCategory(!isCustomCategory)} className="text-indigo-600 hover:text-indigo-700 flex items-center text-xs">
                      <Plus className="w-3 h-3 mr-1" /> {isCustomCategory ? 'Select Existing' : 'Add New'}
                    </button>
                  </label>
                  {isCustomCategory ? (
                    <input
                      type="text"
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-indigo-500"
                      placeholder="Enter new topic..."
                    />
                  ) : (
                    <select 
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-indigo-500"
                    >
                      {allCategories.filter(c => c !== 'All' && c !== 'Saved').map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Type</label>
                  <select 
                    value={newType}
                    onChange={(e) => setNewType(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="Article">Article</option>
                    <option value="Video">Video</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Estimated Time</label>
                  <input 
                    type="text" 
                    value={newMin}
                    onChange={(e) => setNewMin(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-indigo-500"
                    placeholder="e.g. 5 min"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">{newType === 'Video' ? 'YouTube Video URL' : 'Image URL or Upload'}</label>
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      value={newImg}
                      onChange={(e) => setNewImg(e.target.value)}
                      className="flex-1 bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-indigo-500"
                      placeholder={newType === 'Video' ? "https://youtube.com/watch?v=..." : "Paste URL or upload file..."}
                    />
                    {newType !== 'Video' && (
                      <label className="flex items-center gap-1.5 text-xs text-indigo-600 hover:text-indigo-700 bg-indigo-50 px-3 py-2 rounded-lg font-medium cursor-pointer shrink-0">
                        <ImagePlus className="w-4 h-4" />
                        Upload
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            if (e.target.files && e.target.files[0]) {
                              const dataUrl = await fileToDataUrl(e.target.files[0]);
                              setNewImg(dataUrl);
                            }
                          }}
                        />
                      </label>
                    )}
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Content</label>
                <textarea 
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-indigo-500 h-32 resize-none"
                  placeholder="Write the guide content here..."
                ></textarea>
              </div>
            </div>
            <div className="p-4 border-t border-slate-100 flex justify-end gap-3 bg-slate-50">
              <button 
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 rounded-lg font-medium text-slate-600 hover:bg-slate-200 transition-colors"
              >
                Cancel
              </button>
              <button 
                onClick={handleCreateGuide}
                disabled={!newTitle || !newContent}
                className="bg-indigo-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
              >
                Publish Guide
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
