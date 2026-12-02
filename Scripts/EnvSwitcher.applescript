on run
	set actionList to {"切换全局 JDK", "切换项目 JDK", "切换 Maven 配置"}
	set chosenAction to choose from list actionList with prompt "请选择要切换的环境" default items {"切换全局 JDK"}
	if chosenAction is false then return
	set chosenAction to item 1 of chosenAction
	
	if chosenAction is "切换全局 JDK" then
		set versionList to {"1.8", "11", "17", "21"}
		set chosenVersion to choose from list versionList with prompt "选择全局 JDK 版本" default items {"1.8"}
		if chosenVersion is false then return
		do shell script "/Users/yangyang/.jenv/bin/jenv global " & quoted form of (item 1 of chosenVersion)
		display dialog "全局 JDK 已切换为 " & (item 1 of chosenVersion) buttons {"好"} default button "好"
		
	else if chosenAction is "切换项目 JDK" then
		set projectFolder to choose folder with prompt "选择要写入 .java-version 的项目目录"
		set versionList to {"1.8", "11", "17", "21"}
		set chosenVersion to choose from list versionList with prompt "选择项目 JDK 版本" default items {"1.8"}
		if chosenVersion is false then return
		set versionFile to POSIX path of projectFolder & ".java-version"
		do shell script "/bin/echo -n " & quoted form of (item 1 of chosenVersion) & " > " & quoted form of versionFile
		display dialog "项目 JDK 已切换为 " & (item 1 of chosenVersion) buttons {"好"} default button "好"
		
	else if chosenAction is "切换 Maven 配置" then
		set environmentList to {"nexus", "aliyun"}
		set chosenEnvironment to choose from list environmentList with prompt "选择 Maven 配置" default items {"nexus"}
		if chosenEnvironment is false then return
		set chosenEnvironment to item 1 of chosenEnvironment
		set sourceFile to "/usr/local/maven/conf/settings-" & chosenEnvironment & ".xml"
		set targetFile to "/usr/local/maven/conf/settings.xml"
		set backupFile to "/usr/local/maven/conf/settings.bak"
		set shellCommand to "if [ ! -L " & quoted form of targetFile & " ] && [ -f " & quoted form of targetFile & " ]; then /bin/mv " & quoted form of targetFile & " " & quoted form of backupFile & "; fi; /bin/ln -sfn " & quoted form of sourceFile & " " & quoted form of targetFile
		do shell script shellCommand with administrator privileges
		display dialog "Maven 配置已切换为 " & chosenEnvironment buttons {"好"} default button "好"
	end if
end run
