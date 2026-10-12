const API_URL = "/api";

function getCookie(name) {

    let cookieValue = null;

    if (document.cookie) {

        const cookies =
            document.cookie.split(";");

        for (
            let cookie of cookies
        ) {

            cookie = cookie.trim();

            if (
                cookie.startsWith(
                    name + "="
                )
            ) {

                cookieValue =
                    decodeURIComponent(
                        cookie.substring(
                            name.length + 1
                        )
                    );

                break;
            }
        }
    }

    return cookieValue;
}

function escapeHTML(value) {
    const element = document.createElement("span");
    element.textContent = value ?? "";
    return element.innerHTML;
}


async function loadPosts() {

    const response = await fetch(
        `${API_URL}/posts/`
    );

    const posts = await response.json();

    const postsContainer =
        document.getElementById("posts");

    if (!postsContainer) {
        return;
    }

    postsContainer.innerHTML = "";

    posts.forEach(post => {

        postsContainer.innerHTML += `

            <div class="post">

                <h2>
                    ${post.title}
                </h2>

                <p>
                    ${post.content}
                </p>

                <p>
                    Category:
                    ${post.category.name}
                </p>

                <p>
                    Author:
                    ${post.author}
                </p>

                <a
                    href="/post.html?id=${post.id}"
                >
                    Read More
                </a>

            </div>

        `;

    });

}


async function loadPost() {

    const params = new URLSearchParams(
        window.location.search
    );

    const postId = params.get("id");

    if (!postId) {
        return;
    }

    const response = await fetch(
        `${API_URL}/posts/${postId}/`
    );

    const post = await response.json();

    const postContainer =
        document.getElementById("post");

    const postActions =
        document.body.dataset.username === post.author
            ? `
                <p>
                    <a href="/edit-post.html?id=${post.id}">Edit Post</a>
                    <button type="button" onclick="deletePost()">Delete Post</button>
                </p>
            `
            : "";

    postContainer.innerHTML = `
        <h1>${escapeHTML(post.title)}</h1>
        <p>Category: ${escapeHTML(post.category.name)}</p>
        <p>Author: ${escapeHTML(post.author)}</p>
        <p>${escapeHTML(post.content)}</p>
        <small>${escapeHTML(post.created_at)}</small>
        ${postActions}
    `;
}


async function loadComments() {

    const params = new URLSearchParams(
        window.location.search
    );

    const postId = params.get("id");

    if (!postId) {
        return;
    }

    const response = await fetch(
        `${API_URL}/comments/`
    );

    const comments = await response.json();

    const commentsContainer =
        document.getElementById("comments");

    commentsContainer.innerHTML = "";

    const postComments =
        comments.filter(
            comment => comment.post == postId
        );

    if (postComments.length === 0) {

        commentsContainer.innerHTML =
            "<p>No comments yet.</p>";

        return;
    }

    postComments.forEach(comment => {

        commentsContainer.innerHTML += `

            <div class="post">

                <strong>
                    ${comment.author}
                </strong>

                <p>
                    ${comment.content}
                </p>

                <small>
                    ${comment.created_at}
                </small>

            </div>

        `;

    });

}


async function addComment(event) {

    event.preventDefault();

    const params = new URLSearchParams(
        window.location.search
    );

    const postId = params.get("id");

    const content =
        document.getElementById(
            "comment-content"
        ).value;

    const response = await fetch(
        `${API_URL}/comments/`,
        {
            method: "POST",
            

            headers: {
                "Content-Type":
                    "application/json",
                "X-CSRFToken":
                getCookie("csrftoken")
            },

            body: JSON.stringify({
                post: postId,
                content: content
            })
        }
    );

    if (response.ok) {

        document.getElementById(
            "comment-content"
        ).value = "";

        loadComments();

    } else {

        alert(
            "Please login before commenting."
        );

    }

}

async function submitAuthForm(event, endpoint, usernameId, passwordId, messageId) {
    event.preventDefault();

    const message = document.getElementById(messageId);
    const formData = new FormData();
    formData.append(
        "username",
        document.getElementById(usernameId).value.trim()
    );
    formData.append(
        "password",
        document.getElementById(passwordId).value
    );

    message.textContent = "";

    try {
        const response = await fetch(
            `${API_URL}/${endpoint}/`,
            {
                method: "POST",
                headers: {
                    "X-CSRFToken": getCookie("csrftoken") || ""
                },
                body: formData
            }
        );

        let data = {};
        try {
            data = await response.json();
        } catch {
            data = {};
        }

        if (!response.ok) {
            message.textContent =
                data.error || `Request failed (${response.status}).`;
            return;
        }

        window.location.assign("/");
    } catch {
        message.textContent =
            "Could not connect to the server. Please try again.";
    }
}

function registerUser(event) {
    return submitAuthForm(
        event,
        "register",
        "register-username",
        "register-password",
        "register-message"
    );
}

function loginUser(event) {
    return submitAuthForm(
        event,
        "login",
        "login-username",
        "login-password",
        "login-message"
    );
}

const registerForm =
    document.getElementById(
        "register-form"
    );

if (registerForm) {

    registerForm.addEventListener(
        "submit",
        registerUser
    );

}


const loginForm =
    document.getElementById(
        "login-form"
    );

if (loginForm) {

    loginForm.addEventListener(
        "submit",
        loginUser
    );

}


loadPosts();


if (
    document.getElementById("post")
) {

    loadPost();

    loadComments();

}


const commentForm =
    document.getElementById(
        "comment-form"
    );

if (commentForm) {

    commentForm.addEventListener(
        "submit",
        addComment
    );

}


async function loadCategories() {

    const categorySelect =
        document.getElementById(
            "post-category"
        );

    if (!categorySelect) {
        return;
    }


    const response = await fetch(
        `${API_URL}/categories/`
    );


    const categories =
        await response.json();


    categories.forEach(category => {

        categorySelect.innerHTML += `

            <option value="${category.id}">
                ${category.name}
            </option>

        `;

    });

}


async function createPost(event) {

    event.preventDefault();


    const title =
        document.getElementById(
            "post-title"
        ).value;


    const content =
        document.getElementById(
            "post-content"
        ).value;


    const category =
        document.getElementById(
            "post-category"
        ).value;


    const response = await fetch(
        `${API_URL}/posts/`,
        {

            method: "POST",

            headers: {

                "Content-Type":
                    "application/json",

                "X-CSRFToken":
                    getCookie("csrftoken")

            },

            body: JSON.stringify({

                title: title,

                content: content,

                category_id: Number(category)

            })

        }
    );


    const data =
        await response.json();


    const message =
        document.getElementById(
            "post-message"
        );


    if (response.ok) {

        message.textContent =
            "Post created successfully!";


        window.location.href =
            `/post.html?id=${data.id}`;

    } else {

        message.textContent =
            "You must be logged in to create a post.";

        console.log(data);

    }

}

const createPostForm =
    document.getElementById(
        "create-post-form"
    );


if (createPostForm) {

    createPostForm.addEventListener(
        "submit",
        createPost
    );

    loadCategories();

}

async function loadEditPost() {

    const form =
        document.getElementById(
            "edit-post-form"
        );

    if (!form) {
        return;
    }


    const params =
        new URLSearchParams(
            window.location.search
        );


    const postId =
        params.get("id");


    const response =
        await fetch(
            `${API_URL}/posts/${postId}/`
        );


    const post =
        await response.json();


    document.getElementById(
        "edit-title"
    ).value = post.title;


    document.getElementById(
        "edit-content"
    ).value = post.content;


    await loadEditCategories(
        post.category.id
    );

}


async function loadEditCategories(
    currentCategory
) {

    const select =
        document.getElementById(
            "edit-category"
        );


    const response =
        await fetch(
            `${API_URL}/categories/`
        );


    const categories =
        await response.json();


    categories.forEach(category => {

        const option =
            document.createElement(
                "option"
            );


        option.value =
            category.id;


        option.textContent =
            category.name;


        if (
            category.id ==
            currentCategory
        ) {

            option.selected = true;

        }


        select.appendChild(option);

    });

}


async function editPost(event) {

    event.preventDefault();


    const params =
        new URLSearchParams(
            window.location.search
        );


    const postId =
        params.get("id");


    const title =
        document.getElementById(
            "edit-title"
        ).value;


    const content =
        document.getElementById(
            "edit-content"
        ).value;


    const category =
        document.getElementById(
            "edit-category"
        ).value;


    const response =
        await fetch(
            `${API_URL}/posts/${postId}/`,
            {

                method: "PUT",

                headers: {

                    "Content-Type":
                        "application/json",

                    "X-CSRFToken":
                        getCookie(
                            "csrftoken"
                        )

                },

                body: JSON.stringify({

                    title: title,

                    content: content,

                    category_id: Number(category)

                })

            }
        );


    if (response.ok) {

        window.location.href =
            `/post.html?id=${postId}`;

    } else {

        document.getElementById(
            "edit-message"
        ).textContent =
            "Unable to update post.";

    }

}

const editPostForm =
    document.getElementById(
        "edit-post-form"
    );


if (editPostForm) {

    editPostForm.addEventListener(
        "submit",
        editPost
    );

    loadEditPost();

}

async function deletePost() {

    const params =
        new URLSearchParams(
            window.location.search
        );


    const postId =
        params.get("id");


    const response =
        await fetch(
            `${API_URL}/posts/${postId}/`,
            {

                method: "DELETE",

                headers: {

                    "X-CSRFToken":
                        getCookie(
                            "csrftoken"
                        )

                }

            }
        );


    if (response.ok) {

        window.location.href = "/";

    } else {

        alert(
            "Unable to delete post."
        );

    }

}

async function logoutUser() {

    const response = await fetch(
        "/api/logout/",
        {
            method: "POST",

            headers: {
                "X-CSRFToken":
                    getCookie("csrftoken")
            }
        }
    );

    if (response.ok) {

        window.location.href = "/";

    } else {

        alert(
            "Unable to logout."
        );
    }
}