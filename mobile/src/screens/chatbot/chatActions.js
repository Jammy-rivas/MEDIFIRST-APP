
let handlers = {
  onNewChat: null,     
  onPickHistory: null, 
};

export const setChatActions = (next) => {
  handlers = { ...handlers, ...next };
};

export const runNewChat = () => {
  if (handlers.onNewChat) handlers.onNewChat();
};

export const runPickHistory = (id) => {
  if (handlers.onPickHistory) handlers.onPickHistory(id);
};
