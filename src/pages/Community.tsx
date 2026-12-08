import { useState, useEffect } from "react";
import {
  MessageSquare,
  Heart,
  Share2,
  MapPin,
  AlertCircle,
  Tag,
  X,
  Trash2,
  Edit3,
  Save,
  CheckCircle2,
  Stethoscope,
  ImagePlus
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../lib/api";
import { fileToDataUrl } from "../lib/imageUtils";

export function Community() {
  const { user } = useAuth();
  const isAdmin = user?.role === "Admin" || user?.accountType === "admin";
  const [tab, setTab] = useState("forum");

  const [equipmentList, setEquipmentList] = useState<any[]>([]);
  const [forumPosts, setForumPosts] = useState<any[]>([]);

  const [newTitle, setNewTitle] = useState("");
  const [newCondition, setNewCondition] = useState("New");
  const [newLocation, setNewLocation] = useState("");
  const [newContact, setNewContact] = useState("");
  const [newImg, setNewImg] = useState("");
  const [revealedContacts, setRevealedContacts] = useState<number[]>([]);

  const [newForumContent, setNewForumContent] = useState("");
  const [newForumImg, setNewForumImg] = useState("");
  const [collapsedComments, setCollapsedComments] = useState<Record<string, boolean>>({});
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});

  // Edit modals state
  const [editingPost, setEditingPost] = useState<any | null>(null);
  const [editPostText, setEditPostText] = useState("");
  const [editPostImg, setEditPostImg] = useState("");

  const [editingComment, setEditingComment] = useState<{
    postId: string;
    commentId: string;
    content: string;
  } | null>(null);

  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [editItemForm, setEditItemForm] = useState({
    title: "",
    condition: "New",
    location: "",
    contact: "",
    img: ""
  });

  const fetchEquipment = async () => {
    try {
      const data = await apiFetch("/equipment");
      setEquipmentList(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchForumPosts = async () => {
    try {
      const data = await apiFetch("/forum");
      setForumPosts(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchEquipment();
    fetchForumPosts();
  }, [user]);

  const handlePostForum = async () => {
    if (!newForumContent.trim() && !newForumImg) return;
    try {
      await apiFetch("/forum", {
        method: "POST",
        body: JSON.stringify({
          content: newForumContent,
          img: newForumImg,
          creatorEmail: user?.email,
          category: "General"
        })
      });
      setNewForumContent("");
      setNewForumImg("");
      fetchForumPosts();
    } catch (error) {
      console.error("Failed to post:", error);
    }
  };

  const handleSaveEditedPost = async () => {
    if (!editingPost) return;
    try {
      const id = editingPost._id || editingPost.id;
      await apiFetch(`/forum/${id}`, {
        method: "PATCH",
        body: JSON.stringify({
          content: editPostText,
          img: editPostImg
        })
      });
      setEditingPost(null);
      fetchForumPosts();
    } catch (error) {
      console.error("Failed to update post:", error);
    }
  };

  const handleDeleteForumPost = async (id: string) => {
    try {
      await apiFetch(`/forum/${id}`, { method: "DELETE" });
      fetchForumPosts();
    } catch (error) {
      console.error("Failed to delete post:", error);
    }
  };

  const handleLikePost = async (id: string) => {
    if (!user) return;
    try {
      await apiFetch(`/forum/${id}/like`, { method: "POST" });
      fetchForumPosts();
    } catch (error) {
      console.error("Failed to like:", error);
    }
  };

  const handleAddComment = async (id: string) => {
    const content = (commentInputs[id] || "").trim();
    if (!user || !content) return;
    try {
      await apiFetch(`/forum/${id}/comment`, {
        method: "POST",
        body: JSON.stringify({
          creatorEmail: user.email,
          content
        })
      });
      setCommentInputs((prev) => ({ ...prev, [id]: "" }));
      setCollapsedComments((prev) => ({ ...prev, [id]: false }));
      fetchForumPosts();
    } catch (error) {
      console.error("Failed to post comment:", error);
    }
  };

  const handleSaveEditedComment = async () => {
    if (!editingComment) return;
    try {
      await apiFetch(
        `/forum/${editingComment.postId}/comment/${editingComment.commentId}`,
        {
          method: "PATCH",
          body: JSON.stringify({ content: editingComment.content })
        }
      );
      setEditingComment(null);
      fetchForumPosts();
    } catch (error) {
      console.error("Failed to edit comment:", error);
    }
  };

  const handleDeleteComment = async (postId: string, commentId: string) => {
    if (!user) return;
    try {
      await apiFetch(`/forum/${postId}/comment/${commentId}`, { method: "DELETE" });
      fetchForumPosts();
    } catch (error) {
      console.error("Failed to delete comment:", error);
    }
  };

  const handlePostItem = async () => {
    if (!newTitle || !newLocation || !newContact) return;
    try {
      await apiFetch("/equipment", {
        method: "POST",
        body: JSON.stringify({
          title: newTitle,
          condition: newCondition,
          location: newLocation,
          contact: newContact,
          img: newImg || "",
          creatorEmail: user?.email
        })
      });
      setNewTitle("");
      setNewCondition("New");
      setNewLocation("");
      setNewContact("");
      setNewImg("");
      fetchEquipment();
    } catch (error) {
      console.error("Failed to post:", error);
    }
  };

  const handleSaveEditedItem = async () => {
    if (!editingItem) return;
    try {
      const id = editingItem._id || editingItem.id;
      await apiFetch(`/equipment/${id}`, {
        method: "PATCH",
        body: JSON.stringify(editItemForm)
      });
      setEditingItem(null);
      fetchEquipment();
    } catch (error) {
      console.error("Failed to update item:", error);
    }
  };

  const handleDeleteItem = async (id: string) => {
    try {
      await apiFetch(`/equipment/${id}`, { method: "DELETE" });
      fetchEquipment();
    } catch (error) {
      console.error("Failed to delete:", error);
    }
  };

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Community & Logistics
          </h1>
          <p className="text-slate-500 mt-1">
            Connect with families, exchange equipment, and find local resources.
          </p>
        </div>

        <div className="flex bg-slate-200/50 p-1 rounded-xl">
          <button
            onClick={() => setTab("forum")}
            className={`px-6 py-2 rounded-lg text-sm font-medium transition-all ${
              tab === "forum"
                ? "bg-white shadow-sm text-slate-900"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            Parent Forum
          </button>
          <button
            onClick={() => setTab("equipment")}
            className={`px-6 py-2 rounded-lg text-sm font-medium transition-all ${
              tab === "equipment"
                ? "bg-white shadow-sm text-slate-900"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            Equipment Exchange
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content Area */}
        <div className="lg:col-span-2 space-y-6">
          {tab === "forum" ? (
            <div className="space-y-4">
              {/* Write Post */}
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
                <textarea
                  placeholder="Share your experience or ask a question..."
                  value={newForumContent}
                  onChange={(e) => setNewForumContent(e.target.value)}
                  className="w-full bg-slate-50 border-none rounded-lg p-3 text-sm focus:ring-0 resize-none h-20"
                ></textarea>
                {newForumImg && (
                  <div className="relative inline-block mt-2">
                    <img
                      src={newForumImg}
                      alt="Preview"
                      className="w-24 h-24 object-cover rounded-lg shadow-sm border border-slate-200"
                    />
                    <button
                      onClick={() => setNewForumImg("")}
                      className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 shadow-sm"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}
                <div className="flex justify-between items-center mt-3 border-t border-slate-100 pt-3">
                  <label className="flex items-center gap-2 text-sm text-indigo-600 hover:text-indigo-700 bg-indigo-50 px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer">
                    <ImagePlus className="w-4 h-4" />
                    Add Image
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        if (e.target.files && e.target.files[0]) {
                          try {
                            const dataUrl = await fileToDataUrl(e.target.files[0]);
                            setNewForumImg(dataUrl);
                          } catch (err) {
                            console.error("Failed to read image", err);
                          }
                        }
                      }}
                    />
                  </label>
                  <button
                    onClick={handlePostForum}
                    disabled={!newForumContent.trim() && !newForumImg}
                    className="bg-slate-900 text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Post
                  </button>
                </div>
              </div>

              {/* Posts */}
              {forumPosts.length === 0 ? (
                <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500 text-sm">
                  No forum posts yet. Be the first to share a post!
                </div>
              ) : (
                forumPosts.map((post, i) => {
                  const postId = post._id || post.id;
                  const canManagePost =
                    isAdmin ||
                    (user?.email && user.email === post.creatorEmail) ||
                    (user?.id && user.id === post.userId);
                  const isPostByDoctor = Boolean(post.creatorIsDoctor);
                  const isCommentsOpen = !collapsedComments[postId];

                  return (
                    <div
                      key={postId || i}
                      className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 relative"
                    >
                      {canManagePost && (
                        <div className="absolute top-4 right-4 flex items-center gap-2">
                          <button
                            onClick={() => {
                              setEditingPost(post);
                              setEditPostText(post.content || "");
                              setEditPostImg(post.img || "");
                            }}
                            className="text-slate-400 hover:text-indigo-600 transition-colors p-1"
                            title="Edit post"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteForumPost(postId)}
                            className="text-slate-400 hover:text-red-500 transition-colors p-1"
                            title="Delete post"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                      <div className="flex items-center gap-3 mb-3">
                        <div
                          className={`w-10 h-10 rounded-full text-white flex items-center justify-center font-bold relative ${
                            isPostByDoctor
                              ? "bg-emerald-600"
                              : "bg-gradient-to-tr from-blue-500 to-indigo-500"
                          }`}
                        >
                          {(post.creatorName || post.creatorEmail)?.charAt(0).toUpperCase() ||
                            "U"}
                          {isPostByDoctor && (
                            <span
                              className="absolute -bottom-0.5 -right-0.5 bg-white rounded-full p-0.5 shadow-sm"
                              title="Authorized Doctor"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 fill-emerald-100" />
                            </span>
                          )}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h4 className="font-semibold text-slate-900 text-sm">
                              {post.creatorName || post.creatorEmail?.split("@")[0] || "User"}
                            </h4>
                            {isPostByDoctor && (
                              <span
                                className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-md text-xs font-semibold"
                                title="Verified & Authorized Doctor"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 fill-emerald-100 shrink-0" />
                                <Stethoscope className="w-3 h-3 text-emerald-600 shrink-0" />
                                <span>Verified Doctor</span>
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500">
                            {new Date(post.createdAt || Date.now()).toLocaleDateString()}
                            {isPostByDoctor && post.creatorSpecialization
                              ? ` · ${post.creatorSpecialization}`
                              : ""}
                          </p>
                        </div>
                      </div>
                      <p className="text-slate-700 text-sm mb-4 leading-relaxed">
                        {post.content}
                      </p>
                      {post.img && !post.img.startsWith("blob:") && (
                        <img
                          src={post.img}
                          alt="Post attachment"
                          className="w-full max-h-96 object-cover rounded-lg mb-4 border border-slate-100"
                        />
                      )}
                      <div className="flex gap-4 border-t border-slate-100 pt-3">
                        <button
                          onClick={() => handleLikePost(postId)}
                          className={`flex items-center gap-1.5 text-xs font-medium transition-colors ${
                            Array.isArray(post.likes) && post.likes.includes(user?.id)
                              ? "text-red-500"
                              : "text-slate-500 hover:text-red-500"
                          }`}
                        >
                          <Heart
                            className={`w-4 h-4 ${
                              Array.isArray(post.likes) && post.likes.includes(user?.id)
                                ? "fill-current"
                                : ""
                            }`}
                          />{" "}
                          {(Array.isArray(post.likes) ? post.likes.length : post.likes) || 0}
                        </button>
                        <button
                          onClick={() =>
                            setCollapsedComments((prev) => ({
                              ...prev,
                              [postId]: !prev[postId]
                            }))
                          }
                          className="flex items-center gap-1.5 text-slate-500 hover:text-blue-500 text-xs font-medium transition-colors"
                        >
                          <MessageSquare className="w-4 h-4" />{" "}
                          {(Array.isArray(post.comments)
                            ? post.comments.length
                            : post.comments) || 0}{" "}
                          Replies
                        </button>
                        <button className="flex items-center gap-1.5 text-slate-500 hover:text-slate-800 text-xs font-medium transition-colors ml-auto">
                          <Share2 className="w-4 h-4" />
                        </button>
                      </div>
                      {isCommentsOpen && (
                        <div className="mt-4 border-t border-slate-100 pt-4 space-y-3">
                          {Array.isArray(post.comments) &&
                            post.comments.map((comment: any, ci: number) => {
                              const cid = comment._id || comment.id;
                              const canManageComment =
                                isAdmin ||
                                (user?.email && user.email === comment.creatorEmail) ||
                                (user?.id && user.id === comment.userId);
                              const isCommentByDoctor = Boolean(comment.creatorIsDoctor);

                              return (
                                <div
                                  key={cid || ci}
                                  className={`flex items-start gap-2.5 p-3 rounded-lg relative transition-colors ${
                                    isCommentByDoctor
                                      ? "bg-emerald-50/70 border border-emerald-200"
                                      : "bg-slate-50 border border-slate-100"
                                  }`}
                                >
                                  <div
                                    className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs shrink-0 relative ${
                                      isCommentByDoctor
                                        ? "bg-emerald-600 text-white"
                                        : "bg-indigo-100 text-indigo-700"
                                    }`}
                                  >
                                    {(comment.creatorName || comment.creatorEmail)
                                      ?.charAt(0)
                                      .toUpperCase() || "U"}
                                    {isCommentByDoctor && (
                                      <span
                                        className="absolute -bottom-0.5 -right-0.5 bg-white rounded-full p-0.5 shadow-sm"
                                        title="Authorized Doctor"
                                      >
                                        <CheckCircle2 className="w-3 h-3 text-emerald-600 fill-emerald-100" />
                                      </span>
                                    )}
                                  </div>
                                  <div className="pr-14 flex-1">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <h5 className="font-semibold text-slate-900 text-xs">
                                        {comment.creatorName ||
                                          comment.creatorEmail?.split("@")[0] ||
                                          "User"}
                                      </h5>
                                      {isCommentByDoctor && (
                                        <span
                                          className="inline-flex items-center gap-1 bg-emerald-100/90 text-emerald-800 border border-emerald-300 px-2 py-0.5 rounded-md text-[11px] font-semibold"
                                          title="Verified & Authorized Doctor"
                                        >
                                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 fill-white shrink-0" />
                                          <Stethoscope className="w-3 h-3 text-emerald-700 shrink-0" />
                                          <span>Verified Doctor ✓</span>
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-slate-700 text-xs mt-1 leading-relaxed">
                                      {comment.content}
                                    </p>
                                  </div>
                                  {canManageComment && (
                                    <div className="absolute top-2 right-2 flex items-center gap-1">
                                      <button
                                        onClick={() =>
                                          setEditingComment({
                                            postId,
                                            commentId: cid,
                                            content: comment.content || ""
                                          })
                                        }
                                        className="text-slate-400 hover:text-indigo-600 transition-colors p-1"
                                        title="Edit comment"
                                      >
                                        <Edit3 className="w-3 h-3" />
                                      </button>
                                      <button
                                        onClick={() => handleDeleteComment(postId, cid)}
                                        className="text-slate-400 hover:text-red-500 transition-colors p-1"
                                        title="Delete comment"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          <div className="flex gap-2">
                            <input
                              type="text"
                              placeholder="Write a reply..."
                              value={commentInputs[postId] || ""}
                              onChange={(e) =>
                                setCommentInputs((prev) => ({
                                  ...prev,
                                  [postId]: e.target.value
                                }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  handleAddComment(postId);
                                }
                              }}
                              className="flex-1 bg-slate-50 border border-slate-200 rounded-lg p-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                            />
                            <button
                              onClick={() => handleAddComment(postId)}
                              disabled={!(commentInputs[postId] || "").trim()}
                              className="bg-indigo-600 text-white px-3 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              Reply
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {/* Add New Equipment Form */}
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
                <h3 className="font-bold text-slate-800 mb-3">Post new equipment</h3>
                <div className="space-y-3">
                  <input
                    type="text"
                    placeholder="Title (e.g. Sensory Swing)"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                  <div className="flex gap-3">
                    <select
                      value={newCondition}
                      onChange={(e) => setNewCondition(e.target.value)}
                      className="flex-1 bg-slate-50 border border-slate-200 rounded-lg p-2 text-sm focus:ring-2 focus:ring-indigo-500 text-slate-600 outline-none"
                    >
                      <option>New</option>
                      <option>Like New</option>
                      <option>Good</option>
                      <option>Fair</option>
                    </select>
                    <input
                      type="text"
                      placeholder="Location"
                      value={newLocation}
                      onChange={(e) => setNewLocation(e.target.value)}
                      className="flex-1 bg-slate-50 border border-slate-200 rounded-lg p-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Contact Email or Phone"
                    value={newContact}
                    onChange={(e) => setNewContact(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                  {newImg && (
                    <div className="relative inline-block mt-2">
                      <img
                        src={newImg}
                        alt="Preview"
                        className="w-24 h-24 object-cover rounded-lg shadow-sm border border-slate-200"
                      />
                      <button
                        onClick={() => setNewImg("")}
                        className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 shadow-sm"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                  <div className="flex justify-between items-center mt-2 border-t border-slate-100 pt-3">
                    <label className="flex items-center gap-2 text-sm text-indigo-600 hover:text-indigo-700 bg-indigo-50 px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer">
                      <ImagePlus className="w-4 h-4" />
                      Add Image
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          if (e.target.files && e.target.files[0]) {
                            try {
                              const dataUrl = await fileToDataUrl(e.target.files[0]);
                              setNewImg(dataUrl);
                            } catch (err) {
                              console.error("Failed to read image", err);
                            }
                          }
                        }}
                      />
                    </label>
                    <button
                      onClick={handlePostItem}
                      disabled={!newTitle || !newLocation || !newContact}
                      className="bg-slate-900 text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Post Item
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                {equipmentList.map((item, i) => {
                  const itemId = item._id || item.id;
                  const canManageItem =
                    isAdmin ||
                    (user?.email && user.email === item.creatorEmail) ||
                    (user?.id && user.id === item.userId);

                  return (
                    <div
                      key={itemId || i}
                      className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden group relative"
                    >
                      {canManageItem && (
                        <div className="absolute top-2 right-2 flex items-center gap-1.5 z-10">
                          <button
                            onClick={() => {
                              setEditingItem(item);
                              setEditItemForm({
                                title: item.title || "",
                                condition: item.condition || "New",
                                location: item.location || "",
                                contact: item.contact || "",
                                img: item.img || ""
                              });
                            }}
                            className="bg-white/90 hover:bg-indigo-50 text-indigo-600 rounded-full p-2 shadow-sm transition-colors"
                            title="Edit item"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteItem(itemId)}
                            className="bg-white/90 hover:bg-red-50 text-red-500 rounded-full p-2 shadow-sm transition-colors"
                            title="Delete item"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                      {item.img && !item.img.startsWith("blob:") ? (
                        <img
                          src={item.img}
                          className="w-full h-44 object-cover"
                          alt={item.title}
                        />
                      ) : (
                        <div className="w-full h-36 bg-slate-100 flex items-center justify-center text-slate-400 text-xs font-medium">
                          Equipment Exchange Listing
                        </div>
                      )}
                      <div className="p-4 relative bg-white">
                        <h3 className="font-bold text-slate-900">{item.title}</h3>
                        <div className="mt-2 space-y-1">
                          <p className="text-xs text-slate-500 flex items-center gap-1">
                            <Tag className="w-3 h-3" /> Cond: {item.condition}
                          </p>
                          <p className="text-xs text-slate-500 flex items-center gap-1">
                            <MapPin className="w-3 h-3" /> {item.location}
                          </p>
                        </div>
                        {revealedContacts.includes(i) ? (
                          <a
                            href={
                              item.contact?.includes("@")
                                ? `mailto:${item.contact}`
                                : `tel:${item.contact}`
                            }
                            className="block w-full mt-4 bg-indigo-600 text-white text-center text-sm font-medium py-2 rounded-lg hover:bg-indigo-700 shadow-sm transition-colors cursor-pointer"
                          >
                            Contact via {item.contact}
                          </a>
                        ) : (
                          <button
                            onClick={() => setRevealedContacts([...revealedContacts, i])}
                            className="w-full mt-4 bg-slate-900 text-white text-sm font-medium py-2 rounded-lg hover:bg-slate-800 shadow-sm transition-colors cursor-pointer"
                          >
                            Request Item
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {equipmentList.length === 0 && (
                  <div className="col-span-2 bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500 text-sm">
                    No equipment listings posted yet.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <div className="bg-blue-50 border border-blue-100 rounded-xl p-5">
            <h3 className="font-bold text-blue-900 mb-2 flex items-center gap-2">
              <AlertCircle className="w-5 h-5" /> Rules of conduct
            </h3>
            <p className="text-sm text-blue-800 leading-relaxed">
              This space is strictly moderated. Comments with the{" "}
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                Verified Doctor ✓
              </span>{" "}
              badge are from authorized medical specialists on our platform.
            </p>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-200">
              <h3 className="font-bold text-slate-900 flex items-center gap-2">
                <MapPin className="w-5 h-5 text-red-500" /> Local Resources
              </h3>
            </div>
            <div className="p-8 text-center text-slate-500">
              <p>No local resources available yet.</p>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Post Modal */}
      {editingPost && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex justify-between items-center">
              <h3 className="font-bold text-slate-900">Edit Post</h3>
              <button
                onClick={() => setEditingPost(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <textarea
                rows={4}
                value={editPostText}
                onChange={(e) => setEditPostText(e.target.value)}
                className="w-full border border-slate-200 rounded-lg p-3 text-sm"
              />
              {editPostImg && (
                <div className="relative inline-block">
                  <img
                    src={editPostImg}
                    alt="Post preview"
                    className="w-28 h-28 object-cover rounded-lg border border-slate-200"
                  />
                  <button
                    onClick={() => setEditPostImg("")}
                    className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
              <div className="flex justify-between items-center">
                <label className="flex items-center gap-2 text-xs text-indigo-600 hover:text-indigo-700 bg-indigo-50 px-3 py-1.5 rounded-lg font-medium cursor-pointer">
                  <ImagePlus className="w-4 h-4" />
                  {editPostImg ? "Change Image" : "Add Image"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      if (e.target.files && e.target.files[0]) {
                        const dataUrl = await fileToDataUrl(e.target.files[0]);
                        setEditPostImg(dataUrl);
                      }
                    }}
                  />
                </label>
                <div className="flex gap-2">
                  <button
                    onClick={() => setEditingPost(null)}
                    className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveEditedPost}
                    className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 flex items-center gap-1.5"
                  >
                    <Save className="w-4 h-4" /> Save
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Comment Modal */}
      {editingComment && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex justify-between items-center">
              <h3 className="font-bold text-slate-900">Edit Comment</h3>
              <button
                onClick={() => setEditingComment(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <textarea
                rows={3}
                value={editingComment.content}
                onChange={(e) =>
                  setEditingComment({ ...editingComment, content: e.target.value })
                }
                className="w-full border border-slate-200 rounded-lg p-3 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setEditingComment(null)}
                  className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveEditedComment}
                  className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4" /> Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Equipment Item Modal */}
      {editingItem && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex justify-between items-center">
              <h3 className="font-bold text-slate-900">Edit Equipment Listing</h3>
              <button
                onClick={() => setEditingItem(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <input
                type="text"
                placeholder="Title"
                value={editItemForm.title}
                onChange={(e) =>
                  setEditItemForm({ ...editItemForm, title: e.target.value })
                }
                className="w-full border border-slate-200 rounded-lg p-2.5 text-sm"
              />
              <select
                value={editItemForm.condition}
                onChange={(e) =>
                  setEditItemForm({ ...editItemForm, condition: e.target.value })
                }
                className="w-full border border-slate-200 rounded-lg p-2.5 text-sm"
              >
                <option>New</option>
                <option>Like New</option>
                <option>Good</option>
                <option>Fair</option>
              </select>
              <input
                type="text"
                placeholder="Location"
                value={editItemForm.location}
                onChange={(e) =>
                  setEditItemForm({ ...editItemForm, location: e.target.value })
                }
                className="w-full border border-slate-200 rounded-lg p-2.5 text-sm"
              />
              <input
                type="text"
                placeholder="Contact"
                value={editItemForm.contact}
                onChange={(e) =>
                  setEditItemForm({ ...editItemForm, contact: e.target.value })
                }
                className="w-full border border-slate-200 rounded-lg p-2.5 text-sm"
              />
              {editItemForm.img && (
                <div className="relative inline-block">
                  <img
                    src={editItemForm.img}
                    alt="Equipment preview"
                    className="w-24 h-24 object-cover rounded-lg border border-slate-200"
                  />
                  <button
                    onClick={() => setEditItemForm({ ...editItemForm, img: "" })}
                    className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
              <div className="flex justify-between items-center">
                <label className="flex items-center gap-2 text-xs text-indigo-600 hover:text-indigo-700 bg-indigo-50 px-3 py-1.5 rounded-lg font-medium cursor-pointer">
                  <ImagePlus className="w-4 h-4" />
                  {editItemForm.img ? "Change Image" : "Upload Image"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      if (e.target.files && e.target.files[0]) {
                        const dataUrl = await fileToDataUrl(e.target.files[0]);
                        setEditItemForm({ ...editItemForm, img: dataUrl });
                      }
                    }}
                  />
                </label>
                <div className="flex gap-2">
                  <button
                    onClick={() => setEditingItem(null)}
                    className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveEditedItem}
                    className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 flex items-center gap-1.5"
                  >
                    <Save className="w-4 h-4" /> Save
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
