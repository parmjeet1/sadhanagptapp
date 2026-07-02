import React, { useState, useEffect } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import CounsellorBottomNavigation from '../../components/counsellor/CounsellorBottomNavigation';
import { getRequest, postRequest, postRequestWithFile } from '../../services/api';
import { processResponse } from '../../utils/apiUtils';

const CounsellorAddContent = () => {
  const navigate = useNavigate();
  const { userDetails } = useOutletContext();
  const [activeTab, setActiveTab] = useState('Add'); // 'Add' or 'View'
  const [contentType, setContentType] = useState('quote');
  const [quoteContent, setQuoteContent] = useState('');
  const [youtubeLink, setYoutubeLink] = useState('');
  const [urlLink, setUrlLink] = useState('');
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);

  // Real Data State
  const [centers, setCenters] = useState([]);
  const [selectedAudience, setSelectedAudience] = useState([]); // Array of { center_id, labels: [] }
  const [currentGroupLabels, setCurrentGroupLabels] = useState({}); // { center_id: [label_objects] }
  const [isLoadingGroups, setIsLoadingGroups] = useState(false);
  // View Content State
  const [publishedContent, setPublishedContent] = useState([]);
  const [isFetchingContent, setIsFetchingContent] = useState(false);
  const [contentPage, setContentPage] = useState(1);
  const [hasMoreContent, setHasMoreContent] = useState(true);
  const [isFetchingMoreContents, setIsFetchingMoreContents] = useState(false);
  const [viewFilterGroup, setViewFilterGroup] = useState('All');
  const [viewFilterLabel, setViewFilterLabel] = useState('All');
  const [viewFilterType, setViewFilterType] = useState('All');
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isPublishing, setIsPublishing] = useState(false);

  const extractYouTubeId = (url) => {
    if (!url) return null;
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11) ? match[2] : null;
  };

  // Compression Utility
  const compressImage = (file) => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target.result;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const MAX_WIDTH = 1200;
          const MAX_HEIGHT = 1200;
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > MAX_WIDTH) {
              height *= MAX_WIDTH / width;
              width = MAX_WIDTH;
            }
          } else {
            if (height > MAX_HEIGHT) {
              width *= MAX_HEIGHT / height;
              height = MAX_HEIGHT;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);

          canvas.toBlob((blob) => {
            const compressedFile = new File([blob], file.name, {
              type: 'image/jpeg',
              lastModified: Date.now(),
            });
            resolve(compressedFile);
          }, 'image/jpeg', 0.8); // 80% quality
        };
      };
    });
  };

  // Fetch groups on mount
  useEffect(() => {
    setIsLoadingGroups(true);
    getRequest('/group-list', { user_id: userDetails?.user_id }, (response) => {
      const res = response.data;
      if (res && res.code === 200) {
        const centersData = Array.isArray(res.data) ? res.data : (res.data?.data || []);
        setCenters(centersData);
      }
      setIsLoadingGroups(false);
    });
  }, [userDetails?.user_id]);

  const fetchPublishedContent = (pageNum = 1, append = false) => {
    if (append) setIsFetchingMoreContents(true);
    else setIsFetchingContent(true);

    const payload = {
      user_id: userDetails.user_id,
      center_id: viewFilterGroup === 'All' ? '' : viewFilterGroup,
      label_id: viewFilterLabel === 'All' ? '' : viewFilterLabel,
      content_type: viewFilterType === 'All' ? '' : viewFilterType,
      page_no: pageNum
    };

    getRequest('/counsellor-content-list', payload, (response) => {
      const res = response.data;
      if (res && res.code === 200) {
        const newData = Array.isArray(res.data) ? res.data : (res.data?.data || []);

        if (append) {
          setPublishedContent(prev => [...prev, ...newData]);
        } else {
          setPublishedContent(newData);
        }

        if (newData.length < 5) setHasMoreContent(false);
        else setHasMoreContent(true);
      }
      setIsFetchingContent(false);
      setIsFetchingMoreContents(false);
    });
  };

  useEffect(() => {
    if (activeTab === 'View') {
      setContentPage(1);
      fetchPublishedContent(1, false);
    }
  }, [activeTab, viewFilterGroup, viewFilterLabel, viewFilterType]);

  const loadMoreLibrary = () => {
    if (isFetchingMoreContents || !hasMoreContent) return;
    const nextPage = contentPage + 1;
    setContentPage(nextPage);
    fetchPublishedContent(nextPage, true);
  };

  const fetchLabelsForGroup = (centerId) => {
    if (currentGroupLabels[centerId]) return;
    getRequest('/lable-list', { user_id: userDetails?.user_id, center_id: centerId }, (response) => {
      const res = response.data;
      if (res && res.code === 200) {
        const labelsData = Array.isArray(res.data) ? res.data : (res.data?.data || []);
        setCurrentGroupLabels(prev => ({
          ...prev,
          [centerId]: labelsData.map(l => ({ id: l.label_id, name: l.label_name }))
        }));
      }
    });
  };

  const toggleGroup = (centerId) => {
    setSelectedAudience(prev => {
      const exists = prev.find(a => a.center_id === centerId);
      if (exists) {
        return prev.filter(a => a.center_id !== centerId);
      } else {
        fetchLabelsForGroup(centerId);
        return [...prev, { center_id: centerId, labels: [] }];
      }
    });
  };

  const toggleLabel = (centerId, labelId) => {
    setSelectedAudience(prev => prev.map(a => {
      if (a.center_id === centerId) {
        const labels = a.labels.includes(labelId)
          ? a.labels.filter(id => id !== labelId)
          : [...a.labels, labelId];
        return { ...a, labels };
      }
      return a;
    }));
  };

  const contentTypes = [
    { id: 'quote', title: 'Quote', icon: 'format_quote' },
    { id: 'Image', title: 'Image', icon: 'image' },
    { id: 'YouTube', title: 'YouTube', icon: 'smart_display' },
    { id: 'URL', title: 'URL', icon: 'link' },
  ];

  return (
    <div className="relative min-h-screen bg-background font-body-md text-on-surface pb-28">
      {/* Atmosphere */}
      <div className="paper-grain"></div>

      {/* Header (TopAppBar Mirror) */}
      <header className="app-fixed fixed top-0 left-0 w-full z-50 flex justify-between items-center px-gutter py-base bg-surface/80 backdrop-blur-md border-b border-hairline">
        <div className="flex items-center gap-2">
          <button onClick={() => navigate(-1)} className="flex items-center text-primary">
            <span className="material-symbols-outlined">arrow_back</span>
          </button>
          <h1 className="font-headline-md text-headline-md-mobile text-tertiary">SadhanaGPT</h1>
        </div>
        <span className="material-symbols-outlined text-primary">notifications</span>
      </header>

      {/* Main Content Canvas */}
      <main className="relative z-10 max-w-md mx-auto px-container-padding pt-24">
        <div className="golden-glow absolute inset-0 -z-10 h-64"></div>

        {/* Title and Tab Toggle */}
        <div className="mb-8">
          <h2 className="font-headline-lg-mobile text-headline-lg-mobile text-tertiary mb-6">Content Hub</h2>
          <div className="flex gap-2">
            <button
              onClick={() => setActiveTab('Add')}
              className={`flex-1 py-2.5 text-center rounded-full font-label-md text-label-md transition-all duration-300 ${activeTab === 'Add'
                ? 'bg-primary-container text-white shadow-saffron'
                : 'bg-surface-container-lowest border border-hairline text-outline'
                }`}
            >
              Create
            </button>
            <button
              onClick={() => setActiveTab('View')}
              className={`flex-1 py-2.5 text-center rounded-full font-label-md text-label-md transition-all duration-300 ${activeTab === 'View'
                ? 'bg-primary-container text-white shadow-saffron'
                : 'bg-surface-container-lowest border border-hairline text-outline'
                }`}
            >
              Library
            </button>
          </div>
        </div>

        {/* Tab Content */}
        {activeTab === 'Add' ? (
          <section className="space-y-section-margin">
            {/* Content Type Selectors */}
            <div>
              <h3 className="font-label-md text-label-md text-secondary uppercase tracking-widest mb-3">Content Type</h3>
              <div className="grid grid-cols-4 gap-3">
                {contentTypes.map((type) => {
                  const isActive = contentType === type.id;
                  return (
                    <button
                      key={type.id}
                      onClick={() => setContentType(type.id)}
                      className={`flex flex-col items-center justify-center p-3 rounded-xl transition-all duration-200 active:scale-95 ${isActive
                        ? 'bg-primary-container text-white shadow-saffron'
                        : 'bg-surface-container-lowest border border-hairline text-on-surface-variant hover:border-primary'
                        }`}
                    >
                      <span className={`material-symbols-outlined mb-1 ${isActive ? 'text-white fill' : 'text-primary'}`}>
                        {type.icon}
                      </span>
                      <span className={`text-[10px] font-label-sm uppercase tracking-wider ${isActive ? 'text-white' : 'text-on-surface-variant'}`}>
                        {type.title}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dynamic Content Input Area */}
            <div className="space-y-4">
              <h3 className="font-label-md text-label-md text-secondary uppercase tracking-widest">
                {contentType === 'quote' ? 'Quote Content' : contentType === 'Image' ? 'Upload Image' : contentType === 'YouTube' ? 'YouTube Link' : 'Website URL'}
              </h3>

              {contentType === 'quote' && (
                <div className="relative rounded-2xl bg-surface-container-lowest border border-hairline overflow-hidden shadow-paper focus-within:border-primary transition-all">
                  {/* Formatting Toolbar */}
                  <div className="flex items-center gap-4 px-4 py-2 bg-surface-container-low border-b border-outline-variant/30">
                    <span className="material-symbols-outlined text-[20px] text-on-surface-variant cursor-pointer">format_bold</span>
                    <span className="material-symbols-outlined text-[20px] text-on-surface-variant cursor-pointer">format_italic</span>
                    <span className="material-symbols-outlined text-[20px] text-on-surface-variant cursor-pointer">format_list_bulleted</span>
                    <div className="h-4 w-px bg-outline-variant mx-1"></div>
                    <span className="material-symbols-outlined text-[20px] text-on-surface-variant cursor-pointer">sentiment_satisfied</span>
                  </div>
                  <div className="relative">
                    <textarea
                      value={quoteContent}
                      onChange={(e) => {
                        if (e.target.value.length <= 500) setQuoteContent(e.target.value);
                      }}
                      placeholder="Share your realizations or a verse..."
                      className="w-full min-h-[180px] p-4 bg-transparent border-none focus:outline-none text-body-md font-body-md text-on-surface placeholder-outline-variant resize-none"
                    />
                    <div className="absolute bottom-3 right-4 text-label-sm font-label-sm text-outline-variant">
                      {quoteContent.length}/500
                    </div>
                  </div>
                </div>
              )}

              {contentType === 'Image' && (
                <div
                  onClick={() => document.getElementById('imageInput').click()}
                  className="relative w-full min-h-[200px] border-2 border-dashed border-outline-variant rounded-2xl bg-surface-container-low flex flex-col items-center justify-center hover:bg-surface-variant/30 transition-all cursor-pointer group overflow-hidden"
                >
                  <input
                    id="imageInput"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files[0];
                      if (file) {
                        setSelectedImage(file);
                        setImagePreview(URL.createObjectURL(file));
                      }
                    }}
                  />

                  {imagePreview ? (
                    <div className="absolute inset-0 w-full h-full">
                      <img src={imagePreview} className="w-full h-full object-cover" alt="Preview" />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                        <p className="text-white font-label-md text-label-md">Change Image</p>
                      </div>
                    </div>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-primary-container text-3xl mb-2 group-hover:scale-110 transition-transform">add_a_photo</span>
                      <p className="text-body-md font-body-md text-on-surface">Upload spiritual art or photos</p>
                      <p className="text-label-sm font-label-sm text-outline mt-1">PNG, JPG or WEBP (max. 5MB)</p>
                    </>
                  )}
                </div>
              )}

              {contentType === 'YouTube' && (
                <div className="relative">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-tertiary">
                    <span className="material-symbols-outlined">smart_display</span>
                  </div>
                  <input
                    type="text"
                    value={youtubeLink}
                    onChange={(e) => setYoutubeLink(e.target.value)}
                    placeholder="Paste YouTube link here..."
                    className="w-full p-4 pl-12 bg-surface-container-lowest border border-hairline rounded-xl text-body-md font-body-md text-on-surface placeholder-outline-variant focus:outline-none focus:border-primary transition-all shadow-paper"
                  />
                </div>
              )}

              {contentType === 'URL' && (
                <div className="relative">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-primary">
                    <span className="material-symbols-outlined">link</span>
                  </div>
                  <input
                    type="text"
                    value={urlLink}
                    onChange={(e) => setUrlLink(e.target.value)}
                    placeholder="Paste website URL here..."
                    className="w-full p-4 pl-12 bg-surface-container-lowest border border-hairline rounded-xl text-body-md font-body-md text-on-surface placeholder-outline-variant focus:outline-none focus:border-primary transition-all shadow-paper"
                  />
                </div>
              )}
            </div>

            {/* Multi-Audience Multi-Select */}
            <div className="space-y-4">
              <h3 className="font-label-md text-label-md text-secondary uppercase tracking-widest">Choose Audience</h3>

              {isLoadingGroups ? (
                <div className="p-4 bg-surface-container rounded-2xl flex items-center justify-center gap-2 border border-hairline">
                  <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
                  <span className="text-label-md font-label-md text-on-surface-variant">Loading groups...</span>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Group Selector */}
                  <div className="flex flex-wrap gap-2">
                    {centers.map(center => {
                      const isSelected = selectedAudience.some(a => a.center_id === center.center_id);
                      return (
                        <button
                          key={center.center_id}
                          onClick={() => toggleGroup(center.center_id)}
                          className={`px-4 py-2 rounded-full text-label-sm font-label-sm transition-all flex items-center gap-2 ${isSelected
                            ? 'bg-primary-container border border-primary-container text-white'
                            : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:border-primary'
                            }`}
                        >
                          <span>{center.name}</span>
                          {isSelected && (
                            <span className="material-symbols-outlined fill text-[16px]">check_circle</span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Respective Labels Selector */}
                  {selectedAudience.map(audienceItem => {
                    const center = centers.find(c => c.center_id === audienceItem.center_id);
                    const labels = currentGroupLabels[audienceItem.center_id] || [];

                    return (
                      <div key={audienceItem.center_id} className="bg-surface-container-low rounded-2xl p-5 border border-hairline">
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-primary-fixed text-primary flex items-center justify-center">
                              <span className="material-symbols-outlined text-[16px]">groups</span>
                            </div>
                            <span className="font-label-md text-label-md text-on-surface">{center?.name}</span>
                          </div>
                          {audienceItem.labels.length === 0 && (
                            <span className="bg-secondary-container/40 text-secondary border border-secondary-fixed-dim/50 px-2 py-0.5 rounded-md text-[10px] font-label-sm uppercase tracking-wider">
                              Broadcast to All
                            </span>
                          )}
                        </div>
                        <p className="text-label-sm font-label-sm text-on-surface-variant leading-snug mb-4 pl-9">
                          Target specific students, or leave unselected to broadcast to everyone in {center?.name}.
                        </p>
                        {labels.length > 0 ? (
                          <div className="flex flex-wrap gap-2">
                            {labels.map(lbl => {
                              const isLabelSelected = audienceItem.labels.includes(lbl.id);
                              return (
                                <button
                                  key={lbl.id}
                                  onClick={() => toggleLabel(audienceItem.center_id, lbl.id)}
                                  className={`px-3 py-1.5 rounded-xl text-label-sm font-label-sm transition-all border ${isLabelSelected
                                    ? 'bg-primary-container border-primary-container text-white'
                                    : 'bg-surface-container-lowest border-hairline text-on-surface-variant hover:border-primary'
                                    }`}
                                >
                                  {lbl.name}
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="text-label-sm font-label-sm text-outline italic">Getting labels...</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col gap-3 pt-2">
              <button
                onClick={async () => {
                  setIsPublishing(true);
                  // Prepare flattened audience lists
                  const group_ids = selectedAudience.map(a => a.center_id);
                  const label_ids = selectedAudience.flatMap(a => a.labels);

                  // Prepare final content based on type
                  let contentData = "";
                  if (contentType === 'quote') contentData = quoteContent;
                  if (contentType === 'YouTube') contentData = youtubeLink;
                  if (contentType === 'URL') contentData = urlLink;

                  try {
                    const formData = new FormData();
                    const uid = userDetails?.user_id || localStorage.getItem('user_id');

                    formData.append('counsellor_id', uid);
                    formData.append('user_id', uid);

                    // Send 'quote' exactly as required by the backend
                    const backendType = contentType.toLowerCase();
                    formData.append('content_type', backendType);

                    formData.append('group_ids', JSON.stringify(group_ids));
                    formData.append('label_ids', JSON.stringify(label_ids));

                    if (contentType === 'Image' && selectedImage) {
                      const compressed = await compressImage(selectedImage);
                      formData.append('image', compressed);
                      // If backend expects 'content' field even for images (as a title or placeholder)
                      formData.append('content', "Image Shared");
                    } else {
                      formData.append('content', contentData);
                    }

                    console.log("Publishing FormData payload...");

                    postRequestWithFile(`/add-new-content?user_id=${uid}`, formData, (response) => {
                      const { message, type } = processResponse(response?.data || response);

                      // Prevent React crash: Extract string if message is an object
                      let finalMessage = message;
                      if (typeof message === 'object' && message !== null) {
                        finalMessage = Object.values(message)[0];
                      }

                      if (type === 'success') {
                        setSuccessMessage(finalMessage);
                        // Reset form state and switch to Library tab
                        setQuoteContent('');
                        setYoutubeLink('');
                        setUrlLink('');
                        setSelectedImage(null);
                        setImagePreview(null);
                        setSelectedAudience([]);
                        setActiveTab('View');
                        setTimeout(() => setSuccessMessage(''), 3000);
                      } else {
                        setErrorMessage(finalMessage || "Failed to publish");
                        setTimeout(() => setErrorMessage(''), 3000);
                      }
                      setIsPublishing(false);
                    });
                  } catch (err) {
                    console.error("Publishing Error:", err);
                    setErrorMessage("Error processing image");
                    setIsPublishing(false);
                  }
                }}
                disabled={selectedAudience.length === 0 || isPublishing}
                className="w-full py-4 rounded-full saffron-gradient text-white font-label-md text-label-md shadow-saffron active:scale-95 transition-transform flex justify-center items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isPublishing ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <span className="material-symbols-outlined text-[20px]">send</span>
                )}
                {isPublishing ? 'Publishing...' : 'Publish to Hub'}
              </button>
              <button
                onClick={() => navigate(-1)}
                className="w-full text-outline bg-transparent py-3 font-label-md text-label-md active:opacity-70 transition-opacity"
              >
                Cancel
              </button>
            </div>
          </section>
        ) : (
          <section className="space-y-6">
            {/* Library Filters */}
            <div className="p-5 rounded-2xl bg-secondary-container/20 border border-secondary-fixed-dim/50">
              <div className="flex items-center gap-3 mb-5">
                <span className="material-symbols-outlined text-secondary">tune</span>
                <div>
                  <h3 className="font-headline-md text-headline-md-mobile text-tertiary leading-none">Filter Library</h3>
                  <p className="text-label-sm font-label-sm text-secondary uppercase tracking-wider mt-1">By target audience</p>
                </div>
              </div>

              <div className="space-y-4">
                {/* Group Filter */}
                <div>
                  <p className="text-label-sm font-label-sm text-secondary uppercase tracking-widest mb-2 px-1">Center / Group</p>
                  <select
                    value={viewFilterGroup}
                    onChange={(e) => {
                      setViewFilterGroup(e.target.value);
                      setViewFilterLabel('All');
                      if (e.target.value !== 'All') fetchLabelsForGroup(e.target.value);
                    }}
                    className="w-full bg-surface-container-lowest border border-hairline focus:border-primary p-4 rounded-xl text-body-md font-body-md text-on-surface shadow-paper outline-none transition-all"
                  >
                    <option value="All">All Groups</option>
                    {centers.map(c => <option key={c.center_id} value={c.center_id}>{c.name}</option>)}
                  </select>
                </div>

                {/* Label Filter */}
                <AnimatePresence>
                  {viewFilterGroup !== 'All' && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                    >
                      <p className="text-label-sm font-label-sm text-secondary uppercase tracking-widest mb-2 px-1">Specific Label</p>
                      <select
                        value={viewFilterLabel}
                        onChange={(e) => setViewFilterLabel(e.target.value)}
                        className="w-full bg-surface-container-lowest border border-hairline focus:border-primary p-4 rounded-xl text-body-md font-body-md text-on-surface shadow-paper outline-none transition-all"
                      >
                        <option value="All">All Labels</option>
                        {(currentGroupLabels[viewFilterGroup] || []).map(l => (
                          <option key={l.id} value={l.id}>{l.name}</option>
                        ))}
                      </select>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Content Type Filter */}
                <div>
                  <p className="text-label-sm font-label-sm text-secondary uppercase tracking-widest mb-2 px-1">Content Type</p>
                  <select
                    value={viewFilterType}
                    onChange={(e) => setViewFilterType(e.target.value)}
                    className="w-full bg-surface-container-lowest border border-hairline focus:border-primary p-4 rounded-xl text-body-md font-body-md text-on-surface shadow-paper outline-none transition-all"
                  >
                    <option value="All">All Types</option>
                    <option value="quote">Quotes / Text</option>
                    <option value="image">Images</option>
                    <option value="youtube">Videos</option>
                    <option value="url">Links</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Published Feed */}
            <div className="space-y-card-gap min-h-[40vh]">
              {isFetchingContent ? (
                <div className="flex flex-col items-center justify-center pt-20 gap-3">
                  <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                  <p className="text-on-surface-variant font-label-md text-label-md">Refreshing library...</p>
                </div>
              ) : publishedContent.length > 0 ? (
                <AnimatePresence mode="popLayout">
                  {publishedContent.map((item, idx) => (
                    <motion.div
                      key={item.id || idx}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.05 }}
                      className="w-full"
                    >
                      {/* Quote / Text Format - Only if NOT a YouTube link */}
                      {(item.content_type === 'quote' || item.content_type === 'text' || item.content_type === '') && !extractYouTubeId(item.content) && (
                        <div className="p-6 rounded-2xl bg-tertiary border border-hairline shadow-paper">
                          <div className="flex justify-between items-start mb-4">
                            <span className="material-symbols-outlined fill text-white/30 text-3xl">format_quote</span>
                            <span className="text-[10px] font-label-sm text-white/70 uppercase tracking-widest">
                              {new Date(item.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                            </span>
                          </div>
                          <p className="font-headline-md text-headline-md-mobile text-white italic mb-4 leading-relaxed">
                            {item.content}
                          </p>
                          <div className="flex items-center justify-between border-t border-white/20 pt-4">
                            <span className="text-[10px] font-label-sm text-white uppercase tracking-widest bg-white/15 px-2 py-1 rounded-lg">Published Quote</span>
                            <p className="text-label-sm font-label-sm text-white">View Details</p>
                          </div>
                        </div>
                      )}

                      {/* Image Format */}
                      {(item.content_type === 'image' || item.content_type === 'image_quote') && (
                        <div className="rounded-2xl bg-surface-container-lowest border border-hairline overflow-hidden shadow-paper">
                          <div className="relative aspect-[4/5]">
                            <img
                              src={item.content.startsWith('http')
                                ? item.content
                                : `${import.meta.env.VITE_IMAGE_URL}${item.content.includes('/') ? item.content : '/uploads/content/' + item.content}`}
                              className="absolute inset-0 w-full h-full object-cover"
                              alt=""
                            />
                            <div className="absolute top-4 right-4 bg-surface/90 backdrop-blur-md px-3 py-1 rounded-full border border-hairline">
                              <span className="text-[10px] font-label-md text-primary uppercase tracking-wider">
                                {new Date(item.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                              </span>
                            </div>
                          </div>
                          <div className="p-5 flex items-center justify-between">
                            <span className="text-[10px] font-label-sm text-primary uppercase tracking-widest bg-primary-fixed px-2 py-1 rounded-lg">Published Image</span>
                            <p className="text-label-sm font-label-sm text-primary">View Details</p>
                          </div>
                        </div>
                      )}

                      {/* YouTube Format - Catch by type OR by link detection */}
                      {(item.content_type === 'youtube' || item.content_type === 'video' || extractYouTubeId(item.content)) && (
                        <div className="rounded-2xl bg-surface-container-lowest border border-hairline overflow-hidden shadow-paper">
                          <div className="aspect-video bg-black">
                            {extractYouTubeId(item.content) ? (
                              <iframe
                                className="w-full h-full"
                                src={`https://www.youtube.com/embed/${extractYouTubeId(item.content)}`}
                                title="YouTube video player"
                                frameBorder="0"
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                allowFullScreen
                              ></iframe>
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-white bg-gray-900 text-label-sm font-label-sm">
                                {item.content}
                              </div>
                            )}
                          </div>
                          <div className="p-5">
                            <div className="flex items-center justify-between mb-4">
                              <span className="text-[10px] font-label-sm text-tertiary uppercase tracking-widest bg-tertiary-fixed/40 px-2 py-1 rounded-lg flex items-center gap-2">
                                <div className="w-1.5 h-1.5 rounded-full bg-tertiary animate-pulse"></div>
                                YouTube Post
                              </span>
                              <span className="text-[10px] font-label-sm text-outline uppercase tracking-widest">
                                {new Date(item.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                              </span>
                            </div>
                            <div className="flex items-center justify-between border-t border-outline-variant/20 pt-4">
                              <p className="text-label-sm font-label-sm text-on-surface-variant truncate max-w-[200px]">{item.content}</p>
                              <p className="text-label-sm font-label-sm text-primary shrink-0 ml-4">View Details</p>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* URL / Link Format */}
                      {(item.content_type === 'url') && (
                        <div
                          onClick={() => window.open(item.content, '_blank')}
                          className="p-6 rounded-2xl bg-surface-container-lowest border border-hairline shadow-paper flex items-center gap-5 cursor-pointer active:scale-[0.98] transition-all"
                        >
                          <div className="w-14 h-14 rounded-xl bg-primary-fixed flex items-center justify-center text-primary flex-shrink-0">
                            <span className="material-symbols-outlined text-[28px]">link</span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between mb-1">
                              <h3 className="font-label-md text-label-md text-on-surface">Published Link</h3>
                              <span className="text-[9px] font-label-sm text-outline uppercase tracking-widest">
                                {new Date(item.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                              </span>
                            </div>
                            <p className="text-label-sm font-label-sm text-on-surface-variant truncate">{item.content}</p>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  ))}
                </AnimatePresence>
              ) : (
                <div className="flex flex-col items-center justify-center py-20 bg-surface-container-low rounded-2xl border border-dashed border-outline-variant">
                  <p className="text-outline font-label-md text-label-md">No content found for this audience</p>
                </div>
              )}

              {/* Load More Button */}
              {hasMoreContent && publishedContent.length >= 5 && (
                <div className="flex justify-center pt-2 pb-10">
                  <button
                    onClick={loadMoreLibrary}
                    disabled={isFetchingMoreContents}
                    className="px-8 py-3 bg-surface-container-lowest border border-hairline rounded-full text-label-md font-label-md text-primary shadow-paper hover:border-primary active:scale-95 transition-all flex items-center gap-2 disabled:opacity-50"
                  >
                    {isFetchingMoreContents ? (
                      <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                      <span className="material-symbols-outlined text-[18px]">expand_more</span>
                    )}
                    {isFetchingMoreContents ? 'Loading...' : 'Load More Content'}
                  </button>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Feedback Toasts */}
        <AnimatePresence>
          {(successMessage || errorMessage) && (
            <motion.div
              initial={{ opacity: 0, y: 50 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className={`app-fixed fixed bottom-24 left-1/2 -translate-x-1/2 z-[100] px-6 py-3 rounded-2xl shadow-xl flex items-center gap-3 border ${successMessage ? 'bg-secondary-container/40 border-secondary-fixed-dim text-secondary' : 'bg-error-container border-error/30 text-on-error-container'
                }`}
            >
              <span className="text-body-md font-label-md">{successMessage || errorMessage}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Reusable Counsellor Bottom Navigation */}
      <CounsellorBottomNavigation />
    </div>
  );
};

export default CounsellorAddContent;
