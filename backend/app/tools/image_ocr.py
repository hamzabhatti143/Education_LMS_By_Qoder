import pytesseract
from PIL import Image
from app.config import settings


def extract_text_from_image(file_path: str, languages: str = "eng+urd") -> str:
    """Extract text from image using OCR."""
    try:
        # Configure Tesseract path from environment variable
        pytesseract.pytesseract.tesseract_cmd = settings.TESSERACT_CMD

        # Open image
        img = Image.open(file_path)

        # Extract text with specified languages
        text = pytesseract.image_to_string(img, lang=languages)

        return text
    except Exception as e:
        raise Exception(f"Failed to extract text from image: {str(e)}")
