import {
    createAsyncThunk,
    createSlice
} from "@reduxjs/toolkit";

import {
    getCreatorConversations as getCreatorConversationsApi,
    getCreatorConversationById as getCreatorConversationByIdApi,
    sendCreatorMessage as sendCreatorMessageApi,
    markCreatorConversationRead as markCreatorConversationReadApi
} from "./messages_api";

import {
    login,
    logout,
    clearAuth
} from "../../auth/auth_slice";


// Fetch creator conversations.
const fetchCreatorConversations = createAsyncThunk(
    "creatorMessages/fetchCreatorConversations",
    async (params = {}, { rejectWithValue }) => {
        try {
            return await getCreatorConversationsApi(params);
        } catch (error) {
            return rejectWithValue(
                error.response?.data?.message ||
                "Unable to fetch conversations"
            );
        }
    }
);


// Fetch one conversation and its messages.
const fetchCreatorConversationById = createAsyncThunk(
    "creatorMessages/fetchCreatorConversationById",
    async (conversationId, { rejectWithValue }) => {
        try {
            return await getCreatorConversationByIdApi(conversationId);
        } catch (error) {
            return rejectWithValue(
                error.response?.data?.message ||
                "Unable to fetch conversation details"
            );
        }
    }
);


// Send a creator message.
const sendCreatorMessage = createAsyncThunk(
    "creatorMessages/sendCreatorMessage",
    async (messageData, { rejectWithValue }) => {
        try {
            return await sendCreatorMessageApi(messageData);
        } catch (error) {
            return rejectWithValue(
                error.response?.data?.message ||
                "Unable to send message"
            );
        }
    }
);


// Mark received messages as read.
const markCreatorConversationRead = createAsyncThunk(
    "creatorMessages/markCreatorConversationRead",
    async (conversationId, { rejectWithValue, getState }) => {
        try {
            const response =
                await markCreatorConversationReadApi(conversationId);

            const user = getState()?.auth?.user;

            return {
                response,
                conversationId,
                currentUserId: user?._id || user?.id || null,
                markedNotificationIds: response?.data?.markedNotificationIds || response?.markedNotificationIds || []
            };
        } catch (error) {
            return rejectWithValue(
                error.response?.data?.message ||
                "Unable to mark messages as read"
            );
        }
    }
);


const initialState = {
    conversations: [],
    selectedConversation: null,
    activeConversationId: null,
    messages: [],
    pagination: null,
    loading: false,
    conversationsLoading: false,
    conversationLoading: false,
    sending: false,
    markingRead: false,
    refreshConversationsNeeded: false,
    error: null,
    successMessage: null
};


const creatorMessagesSlice = createSlice({
    name: "creatorMessages",
    initialState,

    reducers: {
        clearSelectedConversation: (state) => {
            state.selectedConversation = null;
            state.activeConversationId = null;
            state.messages = [];
            state.conversationLoading = false;
        },

        addNewCreatorMessage: (state, action) => {
            const { conversationId, message, currentUserId } = action.payload || {};

            if (!conversationId || !message?._id) return;

            const convIdStr = String(conversationId);
            const selected = state.selectedConversation;
            const selectedId = selected?._id;
            const msgSenderId =
                typeof message.sender === "string"
                    ? message.sender
                    : (message.sender?._id || message.sender?.id);
            const msgReceiverId =
                typeof message.receiver === "string"
                    ? message.receiver
                    : (message.receiver?._id || message.receiver?.id);

            const selectedParticipantIds = (selected?.participants || [])
                .map((p) => String(p?._id || p?.id || p))
                .filter(Boolean);
            const matchesSelectedParticipants =
                selectedParticipantIds.length === 2 &&
                msgSenderId &&
                msgReceiverId &&
                selectedParticipantIds.includes(String(msgSenderId)) &&
                selectedParticipantIds.includes(String(msgReceiverId));

            const matchesSelected =
                Boolean(selectedId && String(selectedId) === convIdStr) ||
                Boolean(selected?.legacyConversationIds?.some((id) => String(id) === convIdStr)) ||
                matchesSelectedParticipants;

            if (matchesSelected) {
                const alreadyExists = state.messages.some(
                    (item) => item._id && String(item._id) === String(message._id)
                );

                if (!alreadyExists) {
                    state.messages.push(message);
                }
            }

            const index = state.conversations.findIndex(
                (conversation) => {
                    if (String(conversation._id) === convIdStr) return true;
                    if (conversation.legacyConversationIds?.some((id) => String(id) === convIdStr)) return true;
                    const pIds = (conversation.participants || []).map((p) => String(p?._id || p?.id || p)).filter(Boolean);
                    return pIds.length === 2 && msgSenderId && msgReceiverId && pIds.includes(String(msgSenderId)) && pIds.includes(String(msgReceiverId));
                }
            );

            if (index !== -1) {
                state.conversations[index].lastMessage = message.message;
                state.conversations[index].lastMessageAt =
                    message.createdAt || message.updatedAt || new Date().toISOString();

                const isCurrentConvSelected = matchesSelected;
                const isSentBySelf =
                    Boolean(currentUserId && msgSenderId && String(msgSenderId) === String(currentUserId));

                if (!isCurrentConvSelected && !isSentBySelf) {
                    state.conversations[index].unreadCount =
                        (Number(state.conversations[index].unreadCount) || 0) + 1;
                }

                const [updatedConv] = state.conversations.splice(index, 1);
                state.conversations.unshift(updatedConv);
            } else {
                state.refreshConversationsNeeded = true;
            }
        },

        setCreatorConversationRead: (state, action) => {
            const { conversationId, readerId } = action.payload || {};

            if (!conversationId || !readerId) return;

            const convIdStr = String(conversationId);
            const selectedId = state.selectedConversation?._id;

            const convIdx = state.conversations.findIndex(
                (c) => String(c._id) === convIdStr
            );
            if (convIdx !== -1) {
                state.conversations[convIdx].unreadCount = 0;
            }

            if (selectedId && String(selectedId) === convIdStr) {
                state.messages = state.messages.map((message) => {
                    const receiverId =
                        typeof message.receiver === "string"
                            ? message.receiver
                            : message.receiver?._id;

                    if (receiverId && String(receiverId) === String(readerId)) {
                        return {
                            ...message,
                            isRead: true
                        };
                    }

                    return message;
                });
            }
        },

        clearMessagesState: () => initialState,

        clearSuccessMessage: (state) => {
            state.successMessage = null;
        },

        clearError: (state) => {
            state.error = null;
        },

        clearConversationRefreshFlag: (state) => {
            state.refreshConversationsNeeded = false;
        }
    },

    extraReducers: (builder) => {
        builder

            // Fetch conversations.
            .addCase(fetchCreatorConversations.pending, (state) => {
                state.loading = true;
                state.conversationsLoading = true;
                state.error = null;
            })

            .addCase(fetchCreatorConversations.fulfilled, (state, action) => {
                state.loading = false;
                state.conversationsLoading = false;

                state.conversations =
                    action.payload?.data?.conversations || [];

                state.pagination =
                    action.payload?.data?.pagination || null;

                state.refreshConversationsNeeded = false;
                state.error = null;
            })

            .addCase(fetchCreatorConversations.rejected, (state, action) => {
                state.loading = false;
                state.conversationsLoading = false;
                state.error =
                    action.payload || "Unable to fetch conversations";
            })


            // Fetch conversation details.
            .addCase(fetchCreatorConversationById.pending, (state, action) => {
                state.loading = true;
                state.conversationLoading = true;
                state.activeConversationId = action.meta.arg;
                state.error = null;

                const convIdx = state.conversations.findIndex(
                    (c) => String(c._id) === String(action.meta.arg)
                );
                if (convIdx !== -1) {
                    state.conversations[convIdx].unreadCount = 0;
                }
            })

            .addCase(fetchCreatorConversationById.fulfilled, (state, action) => {
                if (
                    !state.activeConversationId ||
                    String(state.activeConversationId) !== String(action.meta.arg)
                ) {
                    return;
                }

                state.loading = false;
                state.conversationLoading = false;

                state.selectedConversation =
                    action.payload?.data?.conversation || null;

                state.messages =
                    action.payload?.data?.messages || [];

                state.error = null;
            })

            .addCase(fetchCreatorConversationById.rejected, (state, action) => {
                if (
                    !state.activeConversationId ||
                    String(state.activeConversationId) !== String(action.meta.arg)
                ) {
                    return;
                }

                state.loading = false;
                state.conversationLoading = false;

                state.error =
                    action.payload || "Unable to fetch conversation details";
            })


            // Send message.
            .addCase(sendCreatorMessage.pending, (state) => {
                state.sending = true;
                state.error = null;
                state.successMessage = null;
            })

            .addCase(sendCreatorMessage.fulfilled, (state, action) => {
                state.sending = false;

                state.successMessage =
                    action.payload?.message || "Message sent successfully";

                const sentMessage = action.payload?.data?.message;
                const conversationId = action.payload?.data?.conversationId;

                const sentConversationId =
                    conversationId ||
                    (typeof sentMessage?.conversation === "string"
                        ? sentMessage.conversation
                        : sentMessage?.conversation?._id);

                if (sentMessage) {
                    const selected = state.selectedConversation;
                    const selectedId = selected?._id;
                    const msgSenderId =
                        typeof sentMessage.sender === "string"
                            ? sentMessage.sender
                            : (sentMessage.sender?._id || sentMessage.sender?.id);
                    const msgReceiverId =
                        typeof sentMessage.receiver === "string"
                            ? sentMessage.receiver
                            : (sentMessage.receiver?._id || sentMessage.receiver?.id);
                    const selectedParticipantIds = (selected?.participants || [])
                        .map((p) => String(p?._id || p?.id || p))
                        .filter(Boolean);
                    const matchesSelectedParticipants =
                        selectedParticipantIds.length === 2 &&
                        msgSenderId &&
                        msgReceiverId &&
                        selectedParticipantIds.includes(String(msgSenderId)) &&
                        selectedParticipantIds.includes(String(msgReceiverId));

                    const matchesSelected =
                        Boolean(selectedId && sentConversationId && String(selectedId) === String(sentConversationId)) ||
                        Boolean(selected?.legacyConversationIds?.some((id) => String(id) === String(sentConversationId))) ||
                        matchesSelectedParticipants;

                    if (matchesSelected) {
                        const alreadyExists = state.messages.some(
                            (message) =>
                                message._id &&
                                sentMessage._id &&
                                String(message._id) === String(sentMessage._id)
                        );

                        if (!alreadyExists) {
                            state.messages.push(sentMessage);
                        }
                    }

                    const index = state.conversations.findIndex(
                        (conversation) => {
                            if (String(conversation._id) === String(sentConversationId)) return true;
                            if (conversation.legacyConversationIds?.some((id) => String(id) === String(sentConversationId))) return true;
                            const pIds = (conversation.participants || []).map((p) => String(p?._id || p?.id || p)).filter(Boolean);
                            return pIds.length === 2 && msgSenderId && msgReceiverId && pIds.includes(String(msgSenderId)) && pIds.includes(String(msgReceiverId));
                        }
                    );

                    if (index !== -1) {
                        state.conversations[index].lastMessage =
                            sentMessage.message;

                        state.conversations[index].lastMessageAt =
                            sentMessage.createdAt;

                        const [updatedConv] = state.conversations.splice(index, 1);
                        state.conversations.unshift(updatedConv);
                    } else {
                        // A new conversation may have been created.
                        state.refreshConversationsNeeded = true;
                    }
                }

                state.error = null;
            })

            .addCase(sendCreatorMessage.rejected, (state, action) => {
                state.sending = false;
                state.error =
                    action.payload || "Unable to send message";
            })


            // Mark conversation as read.
            .addCase(markCreatorConversationRead.pending, (state) => {
                state.markingRead = true;
                state.error = null;
            })

            .addCase(markCreatorConversationRead.fulfilled, (state, action) => {
                state.markingRead = false;

                const creatorId = action.payload?.currentUserId;
                const reqConversationId = action.payload?.conversationId;
                const selectedId = state.selectedConversation?._id;

                if (
                    creatorId &&
                    selectedId &&
                    reqConversationId &&
                    String(selectedId) === String(reqConversationId)
                ) {
                    state.messages = state.messages.map((message) => {
                        const receiverId =
                            typeof message.receiver === "string"
                                ? message.receiver
                                : message.receiver?._id;

                        if (
                            receiverId &&
                            String(receiverId) === String(creatorId)
                        ) {
                            return {
                                ...message,
                                isRead: true
                            };
                        }

                        return message;
                    });
                }

                if (reqConversationId) {
                    const convIdx = state.conversations.findIndex(
                        (c) => String(c._id) === String(reqConversationId)
                    );
                    if (convIdx !== -1) {
                        state.conversations[convIdx].unreadCount = 0;
                    }
                }

                state.error = null;
            })

            .addCase(markCreatorConversationRead.rejected, (state, action) => {
                state.markingRead = false;
                state.error =
                    action.payload || "Unable to mark messages as read";
            })


            // Reset state on authentication changes.
            .addCase(login.fulfilled, () => initialState)
            .addCase(logout.fulfilled, () => initialState)
            .addCase(clearAuth, () => initialState);
    }
});


export const {
    clearSelectedConversation,
    addNewCreatorMessage,
    setCreatorConversationRead,
    clearMessagesState,
    clearSuccessMessage,
    clearError,
    clearConversationRefreshFlag
} = creatorMessagesSlice.actions;


export {
    fetchCreatorConversations,
    fetchCreatorConversationById,
    sendCreatorMessage,
    markCreatorConversationRead
};


export default creatorMessagesSlice.reducer;
