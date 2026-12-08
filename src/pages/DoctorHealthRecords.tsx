import { useState, useEffect } from "react";
import { Folder, File, Search, ChevronRight, User, Trash2 } from "lucide-react";
import { apiFetch } from "../lib/api";
import { useAuth } from "../context/AuthContext";

export function DoctorHealthRecords() {
  const { user } = useAuth();
  const isAdmin = user?.role === "Admin" || user?.accountType === "admin";
  const [patients, setPatients] = useState<any[]>([]);
  const [activePatient, setActivePatient] = useState<any | null>(null);
  const [documents, setDocuments] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [patientSearch, setPatientSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const fetchPatients = async () => {
    try {
      setLoading(true);
      const data = await apiFetch("/children");
      setPatients(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error(e);
      setPatients([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPatients();
  }, []);

  const handlePatientSelect = async (patient: any) => {
    setActivePatient(patient);
    try {
      const data = await apiFetch(`/documents/${patient._id}`);
      setDocuments(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error(e);
      setDocuments([]);
    }
  };

  const handleDeleteDocument = async (docId: string) => {
    try {
      await apiFetch(`/documents/${docId}`, { method: "DELETE" });
      setDocuments((prev) => prev.filter((d) => d._id !== docId));
    } catch (e) {
      console.error(e);
    }
  };

  const filteredPatients = patients.filter((p) =>
    p.name?.toLowerCase().includes(patientSearch.toLowerCase())
  );

  const filteredDocs = documents.filter(
    (doc) =>
      doc.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.type?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div className="flex justify-between items-end mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Patient Records
          </h1>
          <p className="text-slate-500 mt-1">
            Review health history and documents for registered patients.
          </p>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col md:flex-row min-h-[600px]">
        {/* Patient List Sidebar */}
        <div className="w-full md:w-80 border-r border-slate-200 bg-slate-50 flex flex-col">
          <div className="p-4 border-b border-slate-200">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search patients..."
                value={patientSearch}
                onChange={(e) => setPatientSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="p-6 text-center text-sm text-slate-500">
                Loading patients...
              </div>
            ) : filteredPatients.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">
                No patient records found in the database.
              </div>
            ) : (
              filteredPatients.map((patient) => (
                <button
                  key={patient._id}
                  onClick={() => handlePatientSelect(patient)}
                  className={`w-full text-left p-4 border-b border-slate-100 transition-colors flex items-center justify-between ${
                    activePatient?._id === patient._id
                      ? "bg-blue-50"
                      : "hover:bg-slate-100"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm ${
                        activePatient?._id === patient._id
                          ? "bg-blue-200 text-blue-700"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {patient.name?.charAt(0) || "P"}
                    </div>
                    <div>
                      <h3
                        className={`font-semibold text-sm ${
                          activePatient?._id === patient._id
                            ? "text-blue-900"
                            : "text-slate-900"
                        }`}
                      >
                        {patient.name}
                      </h3>
                      {patient.dateOfBirth && (
                        <p className="text-xs text-slate-500 tabular-nums">
                          {new Date().getFullYear() -
                            new Date(patient.dateOfBirth).getFullYear()}{" "}
                          years old
                        </p>
                      )}
                    </div>
                  </div>
                  <ChevronRight
                    className={`w-4 h-4 ${
                      activePatient?._id === patient._id
                        ? "text-blue-500"
                        : "text-slate-300"
                    }`}
                  />
                </button>
              ))
            )}
          </div>
        </div>

        {/* Documents Vault */}
        <div className="flex-1 p-8 flex flex-col bg-white">
          {!activePatient ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center text-slate-500">
              <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                <User className="w-8 h-8 text-slate-400" />
              </div>
              <h2 className="text-xl font-semibold text-slate-700">
                Select a Patient
              </h2>
              <p className="mt-2 text-sm max-w-sm">
                Choose a patient from the list to view their complete medical history
                and uploaded documents.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-8 pb-6 border-b border-slate-100 gap-4">
                <div>
                  <h2 className="text-2xl font-bold text-slate-900">
                    {activePatient.name}
                  </h2>
                  <div className="flex gap-4 mt-2 text-sm text-slate-500">
                    {activePatient.dateOfBirth && (
                      <span>
                        DOB: {new Date(activePatient.dateOfBirth).toLocaleDateString()}
                      </span>
                    )}
                    {activePatient.diagnosis && (
                      <span>
                        Diagnosis:{" "}
                        {Array.isArray(activePatient.diagnosis)
                          ? activePatient.diagnosis.join(", ")
                          : activePatient.diagnosis}
                      </span>
                    )}
                  </div>
                </div>
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search records..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none w-full sm:w-64"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {filteredDocs.map((doc, i) => (
                  <div
                    key={doc._id || i}
                    className="flex flex-col gap-3 p-4 border border-slate-200 rounded-xl hover:shadow-sm transition-all hover:border-blue-200"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div
                        className="flex items-start gap-4 cursor-pointer flex-1"
                        onClick={() => {
                          if (doc.fileData) {
                            const a = document.createElement("a");
                            a.href = doc.fileData;
                            a.download = doc.title || "document";
                            a.click();
                          }
                        }}
                      >
                        <div
                          className={`p-3 rounded-lg shrink-0 ${
                            doc.type === "Evaluation"
                              ? "bg-blue-50 text-blue-500"
                              : doc.type === "Prescription"
                              ? "bg-green-50 text-green-500"
                              : "bg-purple-50 text-purple-500"
                          }`}
                        >
                          {doc.type === "Lab Results" || doc.type === "Prescription" ? (
                            <File className="w-6 h-6" />
                          ) : (
                            <Folder className="w-6 h-6" />
                          )}
                        </div>
                        <div>
                          <h3 className="font-semibold text-slate-900 pr-2 hover:text-blue-600">
                            {doc.title}
                          </h3>
                          <div className="flex items-center gap-3 mt-1 text-xs font-medium text-slate-500">
                            <span>{doc.date}</span>
                            <span>·</span>
                            <span>{doc.type}</span>
                          </div>
                        </div>
                      </div>
                      {isAdmin && (
                        <button
                          onClick={() => handleDeleteDocument(doc._id)}
                          className="p-1.5 text-slate-400 hover:text-red-500"
                          title="Delete document"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    {doc.fileData?.startsWith("data:image/") && (
                      <img
                        src={doc.fileData}
                        alt={doc.title}
                        className="w-full h-40 object-cover rounded-lg border border-slate-100"
                      />
                    )}
                  </div>
                ))}
                {filteredDocs.length === 0 && (
                  <div className="col-span-2 text-center text-slate-500 py-10">
                    No documents found for this patient.
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
