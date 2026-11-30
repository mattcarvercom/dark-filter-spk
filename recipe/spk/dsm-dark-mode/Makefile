SPK_NAME = dsm-dark-mode
SPK_VERS = 0.1.0
SPK_REV = 1
SPK_ICON = src/dsm-dark-mode.png

# Plain files for the DSM desktop (no service, no program): one package for every CPU
override ARCH = noarch

REQUIRED_MIN_DSM = 7.2

MAINTAINER = @mattcarvercom
MAINTAINER_URL = https://github.com/mattcarvercom
DISPLAY_NAME = Dark Mode
DESCRIPTION = A dark theme for the DSM desktop. It darkens windows and text while keeping pictures, icons and the wallpaper as they are, and each person can turn it off for their own account.
HOMEPAGE = https://github.com/mattcarvercom/dsm-dark-mode-spk
LICENSE = MIT
CHANGELOG = "Preview release."

STARTABLE = no

# Desktop application: a small window with the on/off switch, plus a hidden app DSM starts in every session
DSM_UI_DIR = app
DSM_APP_NAME = SYNO.SDS.DarkMode.Application
DSM_UI_CONFIG = src/app/config

PRE_COPY_TARGET = dsm_dark_mode_pre_copy
POST_STRIP_TARGET = dsm_dark_mode_extra_install

include ../../mk/spksrc.spk.mk

# No sources to build: DSM 7 needs a non-empty target folder
.PHONY: dsm_dark_mode_pre_copy
dsm_dark_mode_pre_copy:
	mkdir -p $(STAGING_INSTALL_PREFIX)
	echo "Dark Mode" > $(STAGING_INSTALL_PREFIX)/README

.PHONY: dsm_dark_mode_extra_install
dsm_dark_mode_extra_install:
	install -m 755 -d $(STAGING_DIR)/app/texts/enu
	install -m 644 src/app/dark-mode.js src/app/dark.css src/app/dark-frame.css $(STAGING_DIR)/app/
	install -m 644 src/app/texts/enu/strings $(STAGING_DIR)/app/texts/enu/strings
