import os
import aiofiles
from typing import Optional
from app.config import settings


class FileStorage:
    """Abstract file storage layer supporting local and S3."""

    def __init__(self):
        self.provider = settings.STORAGE_PROVIDER
        if self.provider == "s3":
            try:
                import boto3
                self.s3_client = boto3.client(
                    's3',
                    aws_access_key_id=settings.S3_ACCESS_KEY,
                    aws_secret_access_key=settings.S3_SECRET_KEY,
                    region_name=settings.S3_REGION,
                )
                self.bucket = settings.S3_BUCKET
            except ImportError:
                raise ImportError("boto3 is required for S3 storage")

    async def save_file(self, file_content: bytes, filename: str, folder: str = "") -> str:
        """Save file and return the file path/URL."""
        if self.provider == "local":
            return await self._save_local(file_content, filename, folder)
        elif self.provider == "s3":
            return await self._save_s3(file_content, filename, folder)
        else:
            raise ValueError(f"Unsupported storage provider: {self.provider}")

    async def _save_local(self, file_content: bytes, filename: str, folder: str = "") -> str:
        """Save file to local disk."""
        base_dir = settings.UPLOAD_DIR
        folder_path = os.path.join(base_dir, folder) if folder else base_dir
        os.makedirs(folder_path, exist_ok=True)

        file_path = os.path.join(folder_path, filename)

        async with aiofiles.open(file_path, 'wb') as f:
            await f.write(file_content)

        # Return relative path from uploads directory
        return os.path.join(folder, filename) if folder else filename

    async def _save_s3(self, file_content: bytes, filename: str, folder: str = "") -> str:
        """Save file to S3."""
        key = os.path.join(folder, filename) if folder else filename

        self.s3_client.put_object(
            Bucket=self.bucket,
            Key=key,
            Body=file_content,
        )

        # Return S3 URL
        return f"https://{self.bucket}.s3.{settings.S3_REGION}.amazonaws.com/{key}"

    async def delete_file(self, file_path: str) -> bool:
        """Delete a file."""
        if self.provider == "local":
            full_path = os.path.join(settings.UPLOAD_DIR, file_path)
            if os.path.exists(full_path):
                os.remove(full_path)
                return True
            return False
        elif self.provider == "s3":
            self.s3_client.delete_object(Bucket=self.bucket, Key=file_path)
            return True
        return False

    def get_file_url(self, file_path: str) -> str:
        """Get accessible URL for a file."""
        if self.provider == "local":
            return file_path  # Return relative path for dev
        elif self.provider == "s3":
            return f"https://{self.bucket}.s3.{settings.S3_REGION}.amazonaws.com/{file_path}"
        return file_path


# Singleton instance
storage = FileStorage()
