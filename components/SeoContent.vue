<script setup lang="ts">
import { education, experience, profile, projects, skills, socials } from '~/data/cv'
</script>

<!--
  Terminal mode paints its content with JavaScript, so crawlers and screen
  readers would otherwise see an empty page. This renders the whole CV into the
  server HTML, visually hidden.
-->
<template>
  <div class="sr-only">
    <h2>{{ profile.name }} — {{ profile.role }}</h2>
    <p>{{ profile.headline }}</p>
    <p>{{ profile.summary }}</p>
    <p>{{ profile.location }}. {{ profile.availability }}.</p>

    <h3>Contact</h3>
    <ul>
      <li v-for="s in socials" :key="s.key">
        <a :href="s.href">{{ s.label }}: {{ s.value }}</a>
      </li>
    </ul>

    <h3>Skills</h3>
    <ul>
      <li v-for="g in skills" :key="g.field">{{ g.field }}: {{ g.values.join(', ') }}</li>
    </ul>

    <h3>Experience</h3>
    <div v-for="job in experience" :key="job.company">
      <h4>{{ job.role }}, {{ job.company }}</h4>
      <p>{{ job.period }} · {{ job.location }} · {{ job.stack.join(', ') }}</p>
      <ul>
        <li v-for="h in job.highlights" :key="h">{{ h }}</li>
      </ul>
    </div>

    <h3>Projects</h3>
    <div v-for="p in projects" :key="p.name">
      <h4>{{ p.name }} — {{ p.tagline }}</h4>
      <p>{{ p.description }}</p>
      <p>{{ p.stack.join(', ') }}</p>
    </div>

    <h3>Education</h3>
    <ul>
      <li v-for="e in education" :key="e.school">
        {{ e.degree }}, {{ e.school }}, {{ e.period }}. {{ e.note }}
      </li>
    </ul>
  </div>
</template>
