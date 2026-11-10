"use client";

import {
  fits,
  homeWall,
  projects,
  record,
  slice,
} from "./profileWorkspaceData";

import { HomeWall } from "@/profile/workspace/HomeWall";
import { ProjectsWorkspace } from "@/profile/workspace/ProjectsWorkspace";
import { FitsSheet, RecordSheet } from "@/profile/workspace/RecordSheets";
import { SliceView } from "@/profile/workspace/SliceView";

// The six profile surfaces from board 06, in code. Projects and Inside a
// project are one surface here: the list opens the project in place.
export default {
  "1 Home": <HomeWall model={homeWall} />,
  "1 Home, nothing waiting": (
    <HomeWall model={{ ...homeWall, questions: [] }} />
  ),
  "2 Projects, opening in place": <ProjectsWorkspace model={projects} />,
  "4 Your record": <RecordSheet model={record} />,
  "5 What fits": <FitsSheet model={fits} />,
  "6 The slice a reader opens": <SliceView model={slice} />,
};
