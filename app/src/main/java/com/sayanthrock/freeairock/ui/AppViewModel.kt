package com.sayanthrock.freeairock.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.sayanthrock.freeairock.data.ai.AiProvider
import com.sayanthrock.freeairock.data.ai.CodeAnalysisState
import com.sayanthrock.freeairock.data.chat.ChatMessage
import com.sayanthrock.freeairock.data.github.GitHubApiService
import com.sayanthrock.freeairock.data.storage.SecureStorageManager
import com.sayanthrock.freeairock.data.ai.PollinationsApiService
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

class AppViewModel(
    private val secureStorage: SecureStorageManager,
    private val githubApiService: GitHubApiService,
    private val pollinationsApiService: PollinationsApiService,
    private val aiProvider: AiProvider? = null // Optional for now
) : ViewModel() {

    private val _analysisState = MutableStateFlow<CodeAnalysisState>(CodeAnalysisState.Idle)
    val analysisState: StateFlow<CodeAnalysisState> = _analysisState.asStateFlow()

    private val _chatMessages = MutableStateFlow<List<ChatMessage>>(emptyList())
    val chatMessages: StateFlow<List<ChatMessage>> = _chatMessages.asStateFlow()

    fun sendMessage(content: String) {
        val text = content.trim()
        if (text.isEmpty()) return
        val userMsg = ChatMessage(conversationId = 1, role = "user", content = text)
        val aiMsg = ChatMessage(conversationId = 1, role = "model", content = "Generating...")
        _chatMessages.value = _chatMessages.value + listOf(userMsg, aiMsg)
        viewModelScope.launch {
            try {
                val history = _chatMessages.value.dropLast(1).takeLast(20).map {
                    com.sayanthrock.freeairock.data.ai.PollinationsMessage(
                        role = if (it.role == "model") "assistant" else "user",
                        content = it.content
                    )
                }
                val response = pollinationsApiService.generateText(
                    com.sayanthrock.freeairock.data.ai.PollinationsRequest(messages = history, model = "openai")
                ).trim()
                if (response.isEmpty()) throw IllegalStateException("Free AI returned an empty reply. Please try again.")
                _chatMessages.value = _chatMessages.value.dropLast(1) + aiMsg.copy(content = response)
            } catch (e: Exception) {
                _chatMessages.value = _chatMessages.value.dropLast(1) + aiMsg.copy(
                    content = "Could not get a free AI reply: ${e.localizedMessage ?: "network error"}. Check internet and try again."
                )
            }
        }
    }

    fun saveKeys(githubToken: String) {
        secureStorage.saveGitHubToken(githubToken)
    }

    fun analyzeCodeFile(fileName: String, downloadUrl: String?) {
        _analysisState.value = CodeAnalysisState.Loading
        viewModelScope.launch {
            try {
                if (downloadUrl.isNullOrBlank()) throw IllegalArgumentException("No file URL to analyze.")
                val code = githubApiService.downloadRawFile(downloadUrl).string()
                val result = com.sayanthrock.freeairock.data.ai.AiCodeAnalyzer(pollinationsApiService)
                    .analyzeCode(fileName, code)
                _analysisState.value = CodeAnalysisState.Success(result)
            } catch (e: Exception) {
                _analysisState.value = CodeAnalysisState.Error(e.message ?: "Unknown error")
            }
        }
    }

    fun resetAnalysis() {
        _analysisState.value = CodeAnalysisState.Idle
    }
}
