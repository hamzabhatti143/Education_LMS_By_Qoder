import chromadb
from chromadb.config import Settings as ChromaSettings
from typing import List, Dict, Optional
from app.config import settings


class MockChromaClient:
    """Mock ChromaDB client for development without actual ChromaDB server."""
    
    def get_collection(self, name: str):
        return MockCollection()
    
    def create_collection(self, name: str):
        return MockCollection()


class MockCollection:
    """Mock ChromaDB collection."""
    
    def add(self, ids, documents, metadatas):
        pass
    
    def query(self, query_embeddings, n_results=5):
        return {
            "ids": [[]],
            "documents": [[]],
            "metadatas": [[]],
            "distances": [[]]
        }


class ChromaStore:
    """ChromaDB vector store integration."""

    def __init__(self):
        # Initialize ChromaDB client (cloud or local)
        # For development, use mock client; for production, use cloud
        if settings.CHROMA_API_KEY and settings.CHROMA_TENANT:
            # Cloud mode (only if credentials are provided)
            try:
                self.client = chromadb.HttpClient(
                    host=settings.CHROMA_HOST,
                    port=443,
                    ssl=True,
                    headers={
                        "x-chroma-token": settings.CHROMA_API_KEY,
                    },
                    tenant=settings.CHROMA_TENANT,
                    database=settings.CHROMA_DATABASE,
                )
            except Exception:
                # Fallback to mock if connection fails
                print("Warning: Could not connect to ChromaDB Cloud, using mock client")
                self.client = MockChromaClient()
        else:
            # Local development mode - use mock client
            print("Using mock ChromaDB client for development")
            self.client = MockChromaClient()

    def get_or_create_collection(self, collection_name: str):
        """Get or create a collection."""
        try:
            collection = self.client.get_collection(name=collection_name)
        except Exception:
            collection = self.client.create_collection(name=collection_name)
        return collection

    async def add_content(
        self,
        collection_name: str,
        content_id: str,
        text: str,
        metadata: Dict,
        chunk_size: int = 500,
        overlap: int = 50,
    ):
        """Add content to vector store with chunking."""
        collection = self.get_or_create_collection(collection_name)

        # Chunk text
        chunks = self._chunk_text(text, chunk_size, overlap)

        # Mock client stores documents without embeddings (no external API needed)
        if isinstance(self.client, MockChromaClient):
            collection.add(
                ids=[f"{content_id}_chunk_{idx}" for idx in range(len(chunks))],
                documents=chunks,
                metadatas=[{**metadata, "content_id": content_id, "chunk_index": idx} for idx in range(len(chunks))],
            )
            return

        # Generate embeddings using OpenAI
        from openai import OpenAI
        client = OpenAI(api_key=settings.OPENAI_API_KEY)

        ids = []
        documents = []
        metadatas = []

        for idx, chunk in enumerate(chunks):
            # Get embedding
            response = client.embeddings.create(
                model="text-embedding-3-small",
                input=[chunk],
            )
            embedding = response.data[0].embedding

            chunk_id = f"{content_id}_chunk_{idx}"
            ids.append(chunk_id)
            documents.append(chunk)
            metadatas.append({
                **metadata,
                "content_id": content_id,
                "chunk_index": idx,
            })

        # Add to collection
        collection.add(
            ids=ids,
            documents=documents,
            metadatas=metadatas,
        )

    def search(
        self,
        collection_name: str,
        query: str,
        top_k: int = 5,
    ) -> List[Dict]:
        """Search for relevant content."""
        collection = self.get_or_create_collection(collection_name)

        # Get query embedding
        from openai import OpenAI
        client = OpenAI(api_key=settings.OPENAI_API_KEY)

        response = client.embeddings.create(
            model="text-embedding-3-small",
            input=[query],
        )
        query_embedding = response.data[0].embedding

        # Query collection
        results = collection.query(
            query_embeddings=[query_embedding],
            n_results=top_k,
        )

        # Format results
        formatted = []
        if results["documents"]:
            for i, doc in enumerate(results["documents"][0]):
                formatted.append({
                    "text": doc,
                    "metadata": results["metadatas"][0][i] if results["metadatas"] else {},
                    "distance": results["distances"][0][i] if results["distances"] else None,
                })

        return formatted

    def _chunk_text(self, text: str, chunk_size: int = 500, overlap: int = 50) -> List[str]:
        """Split text into overlapping chunks."""
        words = text.split()
        chunks = []

        for i in range(0, len(words), chunk_size - overlap):
            chunk = " ".join(words[i:i + chunk_size])
            if chunk.strip():
                chunks.append(chunk)

        return chunks


# Singleton instance
chroma_store = ChromaStore()
