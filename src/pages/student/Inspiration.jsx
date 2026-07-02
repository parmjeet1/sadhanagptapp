import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useOutletContext } from 'react-router-dom';
import BottomNavigation from '../../components/student/BottomNavigation';
import { getRequest } from '../../services/api';

// Helper to extract YouTube Thumbnail instantly
const getYouTubeThumbnail = (url) => {
  if (!url) return '';
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  return (match && match[2].length === 11)
    ? `https://img.youtube.com/vi/${match[2]}/maxresdefault.jpg`
    : '';
};

// Helper for native Web Share API
const handleShare = async (title, url) => {
  if (navigator.share) {
    try {
      await navigator.share({ title: title || 'Inspiration', text: 'Check this out!', url: url });
    } catch (err) {
      console.log('Error sharing', err);
    }
  } else {
    navigator.clipboard.writeText(url);
    alert("Link copied to clipboard!");
  }
};

const Inspiration = () => {
  const { userDetails } = useOutletContext();
  const [activeFilter, setActiveFilter] = useState('All');
  const [inspirations, setInspirations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [isFetchingMore, setIsFetchingMore] = useState(false);

  const filters = ['All', 'Quote', 'Video', 'Link', 'Image']; // Adjusted to match potential content_types

  // Today's date in the warm Stitch header format
  const todayLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const fetchInspirations = (pageNum = 1, append = false) => {
    if (!userDetails?.user_id) return;

    if (append) setIsFetchingMore(true);
    else setIsLoading(true);

    let typeParam = "";
    if (activeFilter === 'Quote') typeParam = "quote";
    else if (activeFilter === 'Video') typeParam = "youtube";
    else if (activeFilter === 'Link') typeParam = "url";
    else if (activeFilter === 'Image') typeParam = "image";

    const payload = {
      user_id: userDetails.user_id,
      page_no: pageNum,
      search_text: "",
      content_type: typeParam
    };

    getRequest('/student-content-list', payload, (res) => {
      const resData = res?.data;
      if (resData && resData.status === 1) {
        const newData = Array.isArray(resData.data) ? resData.data : (resData.data?.data || []);

        if (append) {
          setInspirations(prev => [...prev, ...newData]);
        } else {
          setInspirations(newData);
        }

        // If less than 5 items returned, assume no more content
        if (newData.length < 5) setHasMore(false);
        else setHasMore(true);
      }
      setIsLoading(false);
      setIsFetchingMore(false);
    });
  };

  useEffect(() => {
    setPage(1);
    fetchInspirations(1, false);
  }, [userDetails, activeFilter]);

  const loadMore = () => {
    if (isFetchingMore || !hasMore) return;
    const nextPage = page + 1;
    setPage(nextPage);
    fetchInspirations(nextPage, true);
  };

  const observerRef = useRef();
  const lastElementRef = useCallback(node => {
    if (isFetchingMore) return;
    if (observerRef.current) observerRef.current.disconnect();
    observerRef.current = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && hasMore) {
        setPage(prevPage => {
          const nextPage = prevPage + 1;
          fetchInspirations(nextPage, true);
          return nextPage;
        });
      }
    });
    if (node) observerRef.current.observe(node);
  }, [isFetchingMore, hasMore, activeFilter, userDetails]);

  const extractYouTubeId = (url) => {
    if (!url) return null;
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11) ? match[2] : null;
  };

  const filteredContent = inspirations; // Filtering now handled by API

  return (
    <div className="min-h-screen bg-background font-body-md text-on-surface pb-32 relative overflow-x-hidden">
      {/* Top AppBar */}
      <header className="sticky top-0 w-full z-40 flex justify-between items-center px-container-padding py-base bg-surface/80 backdrop-blur-md border-b border-hairline">
        <div>
          <h1 className="font-headline-md text-headline-md-mobile text-tertiary">Daily Wisdom</h1>
          <p className="font-label-sm text-label-sm text-outline opacity-80">{todayLabel}</p>
        </div>
        <button className="w-11 h-11 rounded-full flex items-center justify-center text-primary active:scale-90 transition-all">
          <span className="material-symbols-outlined">settings</span>
        </button>
      </header>

      <main className="w-full max-w-2xl mx-auto px-container-padding pt-6">
        {/* Filter Pills */}
        <section className="mb-8 flex gap-3 overflow-x-auto hide-scrollbar py-2">
          {filters.map((filter) => (
            <button
              key={filter}
              onClick={() => setActiveFilter(filter)}
              className={`px-6 py-2 rounded-full font-label-md whitespace-nowrap transition-all ${activeFilter === filter
                ? 'saffron-gradient text-white golden-glow'
                : 'bg-surface-container-lowest border border-hairline text-on-surface-variant hover:bg-surface-container'
                }`}
            >
              {filter}
            </button>
          ))}
        </section>

        {/* Content Feed */}
        <div className="flex flex-col gap-10 min-h-[50vh]">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center pt-20 gap-3">
              <div className="w-8 h-8 border-4 border-primary-fixed border-t-primary rounded-full animate-spin"></div>
              <p className="text-outline font-label-md">Loading inspiration...</p>
            </div>
          ) : filteredContent.length > 0 ? (
            <AnimatePresence mode="popLayout">
              {filteredContent.map((item, idx) => {
                const isLast = idx === filteredContent.length - 1;
                return (
                  <motion.div
                    ref={isLast ? lastElementRef : null}
                    key={item.id || item.title || idx}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ delay: idx * 0.1 }}
                    className="w-full"
                  >
                    {/* Quote / Text Format (Maroon hero card) */}
                    {(!item.content_type || item.content_type === 'text' || item.content_type === 'quote' || item.type === 'text') && (
                      <article className="bg-on-tertiary-fixed rounded-2xl p-8 text-center relative overflow-hidden shadow-[0px_10px_30px_rgba(42,30,22,0.05)]">
                        <div className="absolute top-4 left-4 opacity-10 pointer-events-none">
                          <span className="material-symbols-outlined text-white text-6xl">format_quote</span>
                        </div>
                        <p className="font-headline-md text-headline-md-mobile text-secondary-fixed-dim italic leading-relaxed mb-6 relative z-10">
                          {item.content}
                        </p>
                        <div className="w-12 h-px bg-secondary-fixed/30 mx-auto mb-4"></div>
                        <div className="flex items-center justify-center gap-4 relative z-10">
                          <h4 className="font-label-md text-secondary-fixed tracking-widest uppercase">Daily Wisdom</h4>
                          <button
                            onClick={() => handleShare(item.content, window.location.href)}
                            className="material-symbols-outlined text-secondary-fixed/70 hover:text-secondary-fixed transition-colors text-lg"
                          >
                            share
                          </button>
                        </div>
                      </article>
                    )}

                    {/* Image Format (Tall 4:5) */}
                    {(item.content_type === 'image' || item.content_type === 'image_quote') && (
                      <article className="group bg-surface-container-lowest border border-hairline rounded-2xl overflow-hidden shadow-[0px_10px_30px_rgba(42,30,22,0.05)] transition-transform hover:scale-[1.01]">
                        <div className="aspect-[4/5] relative">
                          <img
                            src={item.content.startsWith('http')
                              ? item.content
                              : `${import.meta.env.VITE_IMAGE_URL}${item.content.includes('/') ? item.content : '/uploads/content/' + item.content}`}
                            className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105"
                            alt=""
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent flex flex-col justify-end p-6">
                            <span className="font-label-sm text-white/80 mb-2 flex items-center gap-2">
                              <span className="material-symbols-outlined text-sm">center_focus_weak</span>
                              Darsana of the Day
                            </span>
                            <h3 className="font-headline-md text-white">Inspiration of the Day</h3>
                          </div>
                        </div>
                        <div className="p-6 flex justify-between items-center bg-surface-container-lowest">
                          <div className="flex gap-4">
                            <span className="material-symbols-outlined text-outline">favorite</span>
                            <button
                              onClick={() => handleShare("Shared Image", item.content)}
                              className="material-symbols-outlined text-outline hover:text-primary transition-colors"
                            >
                              share
                            </button>
                          </div>
                          <span className="material-symbols-outlined text-outline">bookmark</span>
                        </div>
                      </article>
                    )}

                    {/* YouTube Format */}
                    {(item.content_type === 'youtube') && (
                      <article className="bg-surface-container-lowest border border-hairline rounded-2xl overflow-hidden shadow-[0px_10px_30px_rgba(42,30,22,0.05)]">
                        <div className="aspect-video bg-on-surface-variant">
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
                            <div className="w-full h-full flex items-center justify-center text-white">
                              Invalid Video URL
                            </div>
                          )}
                        </div>
                        <div className="p-6">
                          <div className="flex items-center justify-between">
                            <span className="flex items-center gap-2">
                              <div className="w-2 h-2 rounded-full bg-primary animate-pulse"></div>
                              <span className="font-label-sm text-primary uppercase tracking-tighter">Lecture</span>
                            </span>
                            <button
                              onClick={() => handleShare("YouTube Inspiration", item.content)}
                              className="material-symbols-outlined text-outline hover:text-primary transition-colors"
                            >
                              share
                            </button>
                          </div>
                        </div>
                      </article>
                    )}

                    {/* URL / Link Format */}
                    {(item.content_type === 'url') && (
                      <article
                        onClick={() => window.open(item.content, '_blank')}
                        className="bg-surface-container-lowest border border-hairline rounded-2xl p-6 flex gap-4 items-center shadow-[0px_10px_30px_rgba(42,30,22,0.05)] transition-colors hover:bg-surface-container-low cursor-pointer active:scale-[0.98]"
                      >
                        <div className="w-16 h-16 rounded-lg bg-secondary-container flex items-center justify-center shrink-0">
                          <span className="material-symbols-outlined text-on-secondary-container text-3xl">link</span>
                        </div>
                        <div className="flex-grow min-w-0">
                          <h3 className="font-label-md text-primary mb-1 uppercase tracking-wider">Recommended Read</h3>
                          <h4 className="font-headline-md text-headline-md-mobile text-on-surface mb-2 leading-tight truncate">Internal Resource</h4>
                          <div className="flex items-center gap-2 text-outline min-w-0">
                            <span className="font-label-sm truncate max-w-[180px]">{item.content}</span>
                            <span className="material-symbols-outlined text-sm shrink-0">open_in_new</span>
                          </div>
                        </div>
                        <span className="material-symbols-outlined text-outline shrink-0">chevron_right</span>
                      </article>
                    )}
                  </motion.div>
                );
              })}
            </AnimatePresence>
          ) : (
            <div className="text-center pt-10">
              <p className="text-outline font-body-lg">No content found</p>
            </div>
          )}
        </div>

        {/* Loading Spinner for Infinite Scroll */}
        {isFetchingMore && (
          <div className="py-12 flex justify-center">
            <div className="w-8 h-8 border-4 border-primary-fixed border-t-primary rounded-full animate-spin"></div>
          </div>
        )}
      </main>

      <BottomNavigation />
    </div>
  );
};

export default Inspiration;
