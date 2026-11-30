---
layout: default
title: Home
---
<ul>
{% for post in site.posts %}
  <li><a href="{{ post.url | relative_url }}">{{ post.title }}</a> <span class="meta">{{ post.date | date: "%Y-%m-%d" }}</span><br>{{ post.description }}</li>
{% endfor %}
</ul>
