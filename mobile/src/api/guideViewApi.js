import api from './axiosConfig';

// Counts one view of a guide. Fails silently so it never blocks the screen.
export const recordGuideView = (guide) => {
  if (!guide?._id) return Promise.resolve();
  return api
    .post('/first-aid/view', {
      guideKey: String(guide._id),
      title: guide.title || '',
      category: guide.category || '',
    })
    .catch(() => {});
};