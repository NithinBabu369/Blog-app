
import requests
import streamlit as st

st.set_page_config(
    page_title="Script OCR Tester",
    page_icon="📝",
    layout="wide",
)

API_URL = "http://127.0.0.1:8001/ocr/"

st.title("📝 Story & Script OCR")
st.write(
    "Upload photographs of handwritten stories or printed scripts "
    "and convert them into editable text."
)

st.info("Make sure your FastAPI server is running on port 8001.")

uploaded_files = st.file_uploader(
    "Upload your script pages",
    type=["jpg", "jpeg", "png", "webp", "tiff", "bmp"],
    accept_multiple_files=True,
    help="Upload up to 10 images, each no larger than 5 MB.",
)

if uploaded_files:
    st.subheader("Uploaded pages")

    columns = st.columns(min(len(uploaded_files), 3))

    for index, uploaded_file in enumerate(uploaded_files):
        with columns[index % len(columns)]:
            st.image(
                uploaded_file,
                caption=f"Page {index + 1}: {uploaded_file.name}",
                use_container_width=True,
            )

    if st.button("Extract text with OCR", type="primary"):
        files_for_api = []

        for uploaded_file in uploaded_files:
            files_for_api.append(
                (
                    "files",
                    (
                        uploaded_file.name,
                        uploaded_file.getvalue(),
                        uploaded_file.type or "application/octet-stream",
                    ),
                )
            )

        try:
            with st.spinner("Extracting text from your pages..."):
                response = requests.post(
                    API_URL,
                    files=files_for_api,
                    timeout=180,
                )

            if response.ok:
                data = response.json()

                st.session_state["ocr_text"] = data.get(
                    "combined_text", ""
                )
                st.session_state["ocr_pages"] = data.get("pages", [])
                st.session_state["ocr_error"] = None

            else:
                try:
                    error_details = response.json().get(
                        "detail", response.text
                    )
                except ValueError:
                    error_details = response.text

                st.session_state["ocr_error"] = (
                    f"API error ({response.status_code}): "
                    f"{error_details}"
                )

        except requests.RequestException as error:
            st.session_state["ocr_error"] = (
                f"Could not connect to FastAPI: {error}. "
                "Check that the API is running on port 8001."
            )

if st.session_state.get("ocr_error"):
    st.error(st.session_state["ocr_error"])

if "ocr_text" in st.session_state:
    st.divider()
    st.subheader("Extracted text")

    pages = st.session_state.get("ocr_pages", [])

    if pages:
        st.caption(f"Processed {len(pages)} page(s).")

        with st.expander("View text page by page"):
            for page in pages:
                st.markdown(
                    f"**Page {page['page']} — {page['filename']}**"
                )
                st.text(page["text"] or "(No text detected)")

    edited_text = st.text_area(
        "Review and edit your story or script",
        value=st.session_state["ocr_text"],
        height=400,
        key="edited_ocr_text",
    )

    st.download_button(
        "Download extracted text",
        data=edited_text,
        file_name="extracted_script.txt",
        mime="text/plain",
    )
