#!/bin/bash

set -e
set -o pipefail

DEPENDENCIES_LOCATION="$(mktemp -d)"

./dependencies.sh build "$DEPENDENCIES_LOCATION"

# Extra arguments go to Maven, e.g. -Dskip.frontend.tests=true where there is no Chrome.
mvn clean install "$@"
