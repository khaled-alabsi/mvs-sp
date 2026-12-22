// Song video: a song and an effect in, a video that moves with the song out (POST /v1/videos with the model `song-visualizer`, then
// the job is asked about every 2 seconds, then GET /v1/videos/{id}/content once). The effects come from the server's record of the model.
import {useState} from "react";
import {Button, SegmentedControl, Select, Stack, Text} from "@mantine/core";
import {IconDownload} from "@tabler/icons-react";
import * as client from "../api/model_server_client.js";
import {isFieldRefused} from "../api/error_words.js";
import {ErrorNotice} from "../components/ErrorNotice.jsx";
import {AUDIO_TYPE_LIST, FilePicker} from "../components/FilePicker.jsx";
import {ModelField, findToolBlock} from "../components/ModelField.jsx";
import {MoreSettings} from "../components/MoreSettings.jsx";
import {NumberField} from "../components/NumberField.jsx";
import {EmptyStage, RunBar, StagePlate, ToolFieldset, ToolFrame} from "../components/ToolFrame.jsx";
import {formatBytes} from "../model_kinds.js";
import {useModelChoice, useModels} from "../models_context.jsx";
import {useSavedForm} from "../saved_fields.js";
import {findTool} from "../tool_routes.js";
import {useIsTouchScreen} from "../touch_screen.js";
import {useObjectUrl} from "../use_media.js";
import {useRequest} from "../use_request.js";
import {pollVideoJob} from "../video_job_poller.js";
import {useCarriedFile, useOpenedEntry, useWorkbench} from "../workbench_context.jsx";

const TOOL = findTool("song-video");
const SHAPE_LIST = [{value: "1920x1080", label: "Wide"}, {value: "1080x1920", label: "Tall"}];
const DEFAULT_MAX_SMEAR = 8;   // used when the server's facts for the model do not say

// Give me the effects as a dropdown shows them, each with its name's first letter in capitals: {ship: "a spaceship battle"}.
export function buildEffectList(effectDict) {
  return Object.keys(effectDict ?? {}).map((name) => ({value: name, label: name.charAt(0).toUpperCase() + name.slice(1)}));
}

function asSongFile(blob, name) {
  return new File([blob], name, {type: blob.type || "audio/wav"});
}

export function SongVideoTool() {
  const choice = useModelChoice(TOOL.kind);
  const {status} = useModels();
  const {saveResult} = useWorkbench();
  const isTouchScreen = useIsTouchScreen();
  const request = useRequest();
  const [form, setForm] = useSavedForm("form.song-video", {effect: "", size: SHAPE_LIST[0].value, seed: "", smear: ""});
  const [song, setSong] = useState(null);
  const [clip, setClip] = useState(null);
  const [isFetching, setIsFetching] = useState(false);   // true once the video is ready and being fetched: a 404 or 409 then names the clip
  const clipUrl = useObjectUrl(clip);
  const change = (field, value) => setForm((before) => ({...before, [field]: value}));

  const model = choice.selected;
  const details = model && model.details ? model.details : {};
  const effectDict = details.effects ?? {};
  const effectList = buildEffectList(effectDict);
  const effect = effectDict[form.effect] === undefined ? (effectList[0]?.value ?? "") : form.effect;
  const maxSmear = details.max_smear ?? DEFAULT_MAX_SMEAR;
  const block = findToolBlock({status, kind: TOOL.kind, choice});
  const canRun = !block && Boolean(model) && Boolean(song) && effect !== "" && !choice.switching;

  useCarriedFile(TOOL.id, (carried) => setSong(asSongFile(carried.blob, carried.name)));
  useOpenedEntry(TOOL.id, (entry) => {
    const songInput = entry.inputList.find((input) => input.field === "audio");
    setForm((before) => ({...before, ...entry.request}));
    setSong(songInput ? asSongFile(songInput.blob, songInput.name) : null);
    setClip(entry.result.blob);
  });

  const run = async () => {
    setIsFetching(false);
    const made = await request.run(async (signal) => {
      const job = await client.startSongVideo({model: model.id, song, effect, size: form.size, seed: form.seed, smear: form.smear, signal});
      await pollVideoJob(job.id, {getJob: client.getVideoJob, signal});   // asks every 2 seconds
      setIsFetching(true);
      return client.fetchVideoClip(job.id, {signal});   // the server hands the video out once
    });
    if (made) {
      setClip(made);
      saveResult({tool: TOOL.id, model: model.id, request: {...form, effect}, inputList: [{field: "audio", name: song.name, blob: song}],
                  result: {kind: "video", mime: "video/mp4", blob: made}});
    }
  };

  const stage = clip ? (
    <StagePlate title="Song video" facts={`${formatBytes(clip.size)} · MP4`}>
      <video className="clip" src={clipUrl} controls playsInline aria-label="The song video" />
      <div className="result-actions">
        <Button component="a" href={clipUrl} download="song-video.mp4" variant="default" leftSection={<IconDownload size={18} />}>
          Download .mp4
        </Button>
      </div>
    </StagePlate>
  ) : <EmptyStage>The video shows here. A song of 3 minutes takes minutes to draw.</EmptyStage>;

  return (
    <ToolFrame tool={TOOL} onRun={run} stage={stage}
               runBar={<RunBar isRunning={request.isRunning} canRun={canRun} onStop={request.stop} startedAt={request.startedAt}
                               runningText="Drawing the video" />}>
      <Stack gap="md">
        <ModelField id="song-video-model" kind={TOOL.kind} choice={choice} />
        <ToolFieldset block={block}>
        <FilePicker id="song-video-audio" name="audio" label="Song" noun="song" file={song} onFile={setSong} acceptList={AUDIO_TYPE_LIST} />
        <Select id="song-video-effect" name="effect" label="Effect" data={effectList} value={effect || null} searchable={!isTouchScreen}
                allowDeselect={false} description={effectDict[effect] ? `Shows ${effectDict[effect]}.` : ""}
                onChange={(value) => change("effect", value)} error={isFieldRefused(request.error, "effect")} />
        <div>
          <span className="field-label" id="song-video-size-label">Shape of the video</span>
          <SegmentedControl fullWidth data={SHAPE_LIST} value={form.size} onChange={(value) => change("size", value)}
                            aria-labelledby="song-video-size-label" />
        </div>
        <MoreSettings>
          <NumberField id="song-video-seed" name="seed" label="Seed" min={0} allowDecimal={false} hasSteps={false} value={form.seed}
                       onChange={(value) => change("seed", value)} error={isFieldRefused(request.error, "seed")} />
          <NumberField id="song-video-smear" name="smear" label={`Motion blur, 1 (none) to ${maxSmear}`} min={1} max={maxSmear}
                       allowDecimal={false} value={form.smear} onChange={(value) => change("smear", value)}
                       error={isFieldRefused(request.error, "smear")} />
          <Text size="sm" c="dimmed">Another seed gives the same effect with other moments. A motion blur of 4 takes about four times as long as 1.</Text>
        </MoreSettings>
        <ErrorNotice error={request.error} toolName={TOOL.title} modelName={model ? model.id : ""} clip={isFetching ? "fetch" : ""} />
        </ToolFieldset>
      </Stack>
    </ToolFrame>
  );
}
