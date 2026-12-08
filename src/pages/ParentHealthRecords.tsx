import { useState, useEffect } from "react";
import { Folder, File, UploadCloud, Search, CheckCircle, Clock, X, Pencil, Plus } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiFetch, clearApiCache } from "../lib/api";
import { fileToDataUrl } from "../lib/imageUtils";

export function ParentHealthRecords() {
  const [activeTab, setActiveTab] = useState("all");
  const { user } = useAuth();
  const [children, setChildren] = useState<any[]>([]);
  const [activeChildId, setActiveChildId] = useState<string | null>(null);
  const [documents, setDocuments] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [uploadError, setUploadError] = useState("");

  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [uploadData, setUploadData] = useState({ title: "", type: "Evaluation", date: "", childName: "", childAge: "" });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  useEffect(() => {
    fetchChildren();
    fetchDocuments();
  }, []);

  const fetchChildren = async () => {
    try {
      const data = await apiFetch('/children');
      setChildren(Array.isArray(data) ? data : []);
      if (Array.isArray(data) && data.length > 0) {
        setActiveChildId(data[0]._id);
      }
    } catch (e) {
      console.error("Failed to fetch children", e);
    }
  };

  const fetchDocuments = async () => {
    try {
      const data = await apiFetch('/documents');
      setDocuments(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error("Failed to fetch documents", e);
    }
  };

  const handleUploadSubmit = async () => {
    setUploadError("");
    let targetChildId = activeChildId;
    let targetChildName = uploadData.childName.trim();
    
    if (!targetChildName) {
      targetChildName = children.find(c => c._id === activeChildId)?.name || '';
    }

    if (!targetChildName) {
      setUploadError("Please provide the child's name.");
      return;
    }

    if (!selectedFile) {
      setUploadError("Please select a file to upload.");
      return;
    }
    
    if (!uploadData.title) {
      setUploadError("Please provide a title for the document.");
      return;
    }

    if (selectedFile.size > 10 * 1024 * 1024) {
      setUploadError("File is too large. Maximum size is 10MB.");
      return;
    }

    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    const isAllowed = allowedTypes.includes(selectedFile.type) || 
                      selectedFile.name.toLowerCase().match(/\.(pdf|jpg|jpeg|png|webp|doc|docx)$/);
                      
    if (!isAllowed) {
      setUploadError("Unsupported file type. Please upload a PDF, JPEG, PNG, or Word document.");
      return;
    }

    setIsUploading(true);
    setUploadProgress(30);
    
    try {
      const existingChild = children.find(c => c.name?.toLowerCase() === targetChildName.toLowerCase());
      if (existingChild) {
        targetChildId = existingChild._id;
      } else {
        let dateOfBirth = new Date().toISOString();
        if (uploadData.childAge) {
          const dob = new Date();
          dob.setFullYear(dob.getFullYear() - parseInt(uploadData.childAge, 10));
          dateOfBirth = dob.toISOString();
        }

        const newChild = await apiFetch('/children', {
          method: 'POST',
          body: JSON.stringify({ name: targetChildName, dateOfBirth })
        });
        targetChildId = newChild._id;
        setChildren(prev => [...prev, newChild]);
      }

      setUploadProgress(65);
      let newDoc;
      if (selectedFile.type.startsWith('image/')) {
        // Compress image client-side for fast upload & compact MongoDB storage
        const compressedDataUrl = await fileToDataUrl(selectedFile);
        const formData = new FormData();
        formData.append('fileData', compressedDataUrl);
        formData.append('childId', targetChildId!);
        formData.append('title', uploadData.title);
        formData.append('type', uploadData.type);
        formData.append('date', uploadData.date || new Date().toLocaleDateString());
        newDoc = await apiFetch('/documents', {
          method: 'POST',
          body: formData
        });
      } else {
        const formData = new FormData();
        formData.append('file', selectedFile);
        formData.append('childId', targetChildId!);
        formData.append('title', uploadData.title);
        formData.append('type', uploadData.type);
        formData.append('date', uploadData.date || new Date().toLocaleDateString());
        newDoc = await apiFetch('/documents', {
          method: 'POST',
          body: formData
        });
      }

      clearApiCache();
      setUploadProgress(100);
      setDocuments(prev => [...prev, newDoc]);
      if (!activeChildId || activeChildId !== targetChildId) {
        setActiveChildId(targetChildId);
      }
      setIsUploadModalOpen(false);
      setUploadData({ title: "", type: "Evaluation", date: "", childName: "", childAge: "" });
      setSelectedFile(null);
      setIsUploading(false);
      setUploadProgress(0);
    } catch (e: any) {
      setIsUploading(false);
      console.error("Failed to upload document", e);
      setUploadError("Error: " + e.message);
    }
  };

  const [documentToDelete, setDocumentToDelete] = useState<string | null>(null);
  const [childToDelete, setChildToDelete] = useState<string | null>(null);

  const handleDeleteChild = async (childId: string) => {
    try {
      const response = await fetch(`/api/children/${childId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      if (response.ok) {
        setChildren(prev => prev.filter(c => c._id !== childId));
        if (activeChildId === childId) {
          const remaining = children.filter(c => c._id !== childId);
          setActiveChildId(remaining.length > 0 ? remaining[0]._id : null);
        }
        setDocuments(prev => prev.filter(d => d.childId !== childId));
        setChildToDelete(null);
      } else {
        const err = await response.text();
        alert("Failed to delete child: " + err);
      }
    } catch (e: any) {
      console.error("Failed to delete child", e);
      alert("Error: " + e.message);
    }
  };

  const handleDeleteDocument = async (docId: string) => {
    try {
      const response = await fetch(`/api/documents/${docId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      if (response.ok) {
        setDocuments(prev => prev.filter(d => d._id !== docId));
        setDocumentToDelete(null);
      } else {
        const err = await response.text();
        console.error("Failed to delete: " + err);
      }
    } catch (e: any) {
      console.error("Failed to delete document", e);
    }
  };

  const activeChild = children.find(c => c._id === activeChildId);

  const filteredDocs = documents.filter(doc => {
    const matchesChild = !activeChildId || doc.childId === activeChildId;
    const matchesTab = activeTab === 'all' || doc.type?.toLowerCase() === activeTab || doc.type?.toLowerCase().includes(activeTab.slice(0, -1));
    const matchesSearch = doc.title?.toLowerCase().includes(searchQuery.toLowerCase()) || doc.type?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesChild && matchesTab && matchesSearch;
  });

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div className="flex md:flex-row flex-col justify-between items-start md:items-end gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Smart Health Records</h1>
          <p className="text-slate-500 mt-1">Securely manage and share {activeChild?.name?.split(' ')[0] || 'your child'}'s medical history.</p>
        </div>
        <button 
          onClick={() => {
            setUploadData(prev => ({ ...prev, childName: activeChild?.name || '' }));
            setIsUploadModalOpen(true);
          }} 
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium shadow-sm transition-all focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
        >
          <UploadCloud className="w-5 h-5" />
          Upload Document
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col md:flex-row">
        {/* Child Profile Sidebar */}
        <div className="w-full md:w-80 border-r border-slate-200 bg-slate-50 p-6 space-y-6">
          {children.length > 1 && (
            <div className="mb-4">
              <label className="block text-sm font-medium text-slate-700 mb-1">Select Child</label>
              <select 
                value={activeChildId || ''} 
                onChange={(e) => setActiveChildId(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              >
                {children.map(child => (
                  <option key={child._id} value={child._id}>{child.name}</option>
                ))}
              </select>
            </div>
          )}

          {activeChild && (
            <>
              <div className="flex items-center gap-4 group relative">
                <div className="w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold text-xl uppercase">
                  {activeChild.name?.charAt(0) || 'C'}
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold text-slate-900">{activeChild.name}</h2>
                    <button 
                      onClick={() => setChildToDelete(activeChild._id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors"
                      title="Delete child profile"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-sm text-slate-500">
                    {activeChild.dateOfBirth ? `${new Date().getFullYear() - new Date(activeChild.dateOfBirth).getFullYear()} years old` : 'Age unknown'}
                  </p>
                </div>
              </div>
              
              <div className="space-y-4">
                {activeChild.diagnosis && activeChild.diagnosis.length > 0 && (
                  <div>
                    <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Primary Diagnoses</h3>
                    <div className="flex flex-wrap gap-2">
                      {activeChild.diagnosis.map((diag: string, i: number) => (
                        <span key={i} className="bg-white border border-slate-200 px-3 py-1 rounded-full text-sm font-medium text-slate-700">{diag}</span>
                      ))}
                    </div>
                  </div>
                )}
                {activeChild.allergies && activeChild.allergies.length > 0 && (
                  <div>
                    <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Allergies</h3>
                    <div className="flex flex-wrap gap-2">
                      {activeChild.allergies.map((allergy: string, i: number) => (
                        <span key={i} className="bg-red-50 text-red-700 border border-red-100 px-3 py-1 rounded-full text-sm font-medium">{allergy}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
          {!activeChild && (
            <div className="text-slate-500 text-sm">No child profile found.</div>
          )}
        </div>

        {/* Documents Vault */}
        <div className="flex-1 p-6 flex flex-col">
          <div className="flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4 mb-6">
            <div className="flex flex-wrap gap-2">
              {['all', 'evaluation', 'lab results', 'prescription'].map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium capitalize transition-colors ${
                    activeTab === tab ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
            <div className="relative w-full xl:w-auto min-w-[200px]">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input 
                type="text" 
                placeholder="Search records..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredDocs.map((doc, i) => (
              <div 
                key={doc._id || i} 
                className="flex flex-col gap-3 p-4 border border-slate-200 rounded-xl hover:shadow-sm transition-all relative"
              >
                <div className="flex items-start gap-4">
                  <div 
                    className={`p-3 rounded-lg cursor-pointer ${doc.type === 'Evaluation' ? 'bg-blue-50 text-blue-500' : doc.type === 'Prescription' ? 'bg-green-50 text-green-500' : 'bg-purple-50 text-purple-500'}`}
                    onClick={() => {
                      if (doc.fileData) {
                        const a = document.createElement('a');
                        a.href = doc.fileData;
                        a.download = doc.title || 'document';
                        a.click();
                      }
                    }}
                  >
                    {doc.type === 'Lab Results' || doc.type === 'Prescription' ? <File className="w-6 h-6" /> : <Folder className="w-6 h-6" />}
                  </div>
                  <div 
                    className="flex-1 cursor-pointer min-w-0"
                    onClick={() => {
                      if (doc.fileData) {
                        const a = document.createElement('a');
                        a.href = doc.fileData;
                        a.download = doc.title || 'document';
                        a.click();
                      }
                    }}
                  >
                    <h3 className="font-semibold text-slate-900 hover:text-blue-600 transition-colors pr-2 break-words">
                      {doc.title}
                    </h3>
                    <div className="flex items-center gap-3 mt-1 text-xs font-medium text-slate-500">
                      <span>{doc.date || new Date(doc.createdAt).toLocaleDateString()}</span>
                      <span>•</span>
                      <span>{doc.type}</span>
                      {doc.fileData && <span className="ml-auto text-blue-600 flex items-center gap-1"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg> Download</span>}
                    </div>
                  </div>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      setDocumentToDelete(doc._id);
                    }}
                    className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors z-10 flex-shrink-0"
                    title="Delete document"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                {doc.fileData?.startsWith('data:image/') && (
                  <img
                    src={doc.fileData}
                    alt={doc.title}
                    className="w-full h-40 object-cover rounded-lg border border-slate-100"
                  />
                )}
              </div>
            ))}
            {filteredDocs.length === 0 && (
              <div className="col-span-1 md:col-span-2 text-center text-slate-500 py-10">
                No documents found matching your criteria.
              </div>
            )}
          </div>
        </div>
      </div>

      {childToDelete && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-xl overflow-hidden p-6 text-center animate-in fade-in zoom-in-95 duration-200">
            <h2 className="text-xl font-bold text-slate-900 mb-2">Delete Child Profile?</h2>
            <p className="text-slate-500 mb-6 text-sm">Are you sure you want to delete this profile and all associated documents? This action cannot be undone.</p>
            <div className="flex gap-3 justify-center">
              <button 
                onClick={() => setChildToDelete(null)}
                className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg text-sm font-medium transition-colors"
              >
                Cancel
              </button>
              <button 
                onClick={() => handleDeleteChild(childToDelete)}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-medium transition-colors shadow-sm"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {documentToDelete && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-xl overflow-hidden p-6 text-center animate-in fade-in zoom-in-95 duration-200">
            <h2 className="text-xl font-bold text-slate-900 mb-2">Delete Document?</h2>
            <p className="text-slate-500 mb-6 text-sm">Are you sure you want to delete this document? This action cannot be undone.</p>
            <div className="flex gap-3 justify-center">
              <button 
                onClick={() => setDocumentToDelete(null)}
                className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg text-sm font-medium transition-colors"
              >
                Cancel
              </button>
              <button 
                onClick={() => handleDeleteDocument(documentToDelete)}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-medium transition-colors shadow-sm"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {isUploadModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-lg">Upload Document</h3>
              <button onClick={() => setIsUploadModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Child Name</label>
                <input 
                  type="text"
                  list="children-suggestions"
                  value={uploadData.childName}
                  onChange={(e) => setUploadData({...uploadData, childName: e.target.value})}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  placeholder="Enter or select child's name"
                  disabled={isUploading}
                />
                <datalist id="children-suggestions">
                  {children.map(child => (
                    <option key={child._id} value={child.name} />
                  ))}
                </datalist>
              </div>
              {uploadData.childName.trim() !== '' && !children.find(c => c.name?.toLowerCase() === uploadData.childName.trim().toLowerCase()) && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Age</label>
                  <input 
                    type="number"
                    min="0"
                    max="100"
                    value={uploadData.childAge}
                    onChange={(e) => setUploadData({...uploadData, childAge: e.target.value})}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="Enter age (optional)"
                    disabled={isUploading}
                  />
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">File</label>
                <input 
                  type="file" 
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      const file = e.target.files[0];
                      setSelectedFile(file);
                      if (!uploadData.title) {
                        setUploadData(prev => ({...prev, title: file.name.split('.')[0]}));
                      }
                    }
                  }}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-500 outline-none file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Document Title</label>
                <input 
                  type="text" 
                  value={uploadData.title}
                  onChange={(e) => setUploadData({...uploadData, title: e.target.value})}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  placeholder="e.g. Neurology Eval - Dr. Jenkins"
                  disabled={isUploading}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Document Type</label>
                <select 
                  value={uploadData.type}
                  onChange={(e) => setUploadData({...uploadData, type: e.target.value})}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-sm focus:ring-2 focus:ring-blue-500 outline-none text-slate-700"
                  disabled={isUploading}
                >
                  <option value="Evaluation">Evaluation</option>
                  <option value="Lab Results">Lab Results</option>
                  <option value="Prescription">Prescription</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Date</label>
                <input 
                  type="date" 
                  value={uploadData.date}
                  onChange={(e) => setUploadData({...uploadData, date: e.target.value})}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  disabled={isUploading}
                />
              </div>
              
              {isUploading && (
                <div className="pt-2">
                  <div className="w-full bg-slate-200 rounded-full h-2.5">
                    <div className="bg-blue-600 h-2.5 rounded-full transition-all duration-300" style={{ width: `${uploadProgress}%` }}></div>
                  </div>
                  <p className="text-xs text-slate-500 text-center mt-2">Uploading... {uploadProgress}%</p>
                </div>
              )}
            </div>
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-3">
              <button 
                onClick={() => setIsUploadModalOpen(false)}
                className="px-4 py-2 text-slate-600 font-medium hover:bg-slate-200 rounded-lg transition-colors text-sm"
                disabled={isUploading}
              >
                Cancel
              </button>
              <button 
                onClick={handleUploadSubmit}
                disabled={isUploading}
                className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded-lg text-sm font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-sm flex items-center gap-2"
              >
                {isUploading ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Uploading...
                  </>
                ) : (
                  'Upload'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
