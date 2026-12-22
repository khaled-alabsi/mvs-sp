# Service provider

A server that offers this computer's models to other programs over HTTP: voices, new music, pictures, cut-outs, photo enlarging,
transcription, a talking presenter and short video shots. A program asks one address and names the model it wants. The requests follow
OpenAI's shapes.

It comes from [Media Vibe Studio](https://github.com/khaled-alabsi/media-vibe-studio), which still holds its own copy while this
repository is being built.

## Start it

```bash
python main.py serve-models --port 8791
```

`GET /v1/models` lists every model with what it does, whether it is installed, and why it cannot run here when it cannot.

## Install models

```bash
python main.py setup-model-server
```

It lists the models with their download size and installs the ones you name. The server never downloads a model by itself: a request for a
missing model answers HTTP 503 and names this command.

## Settings

`settings/playbook.default.json` holds the defaults. Put this computer's own values (its models folder, its programs) into
`settings/playbook.local.json`, which git ignores; `settings/playbook.local.example.json` shows the keys.

## The page to try it

`model-server-ui/` is a web page with one screen for each service. Its README says how to start it.

## Licence

AGPL-3.0, see `LICENSE` and `NOTICE`. Each model has its own licence, which `GET /v1/models` names.
